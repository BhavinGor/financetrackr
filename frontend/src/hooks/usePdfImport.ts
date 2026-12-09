import { useState, useRef } from 'react';
import { TransactionType } from '../types';
import { parsePdfFile } from '../services/external/pdf';
import { normalizeDate } from '../utils/format';
import { useTransactionStore } from '../stores/transactionStore';
import { useAccountStore } from '../stores/accountStore';

export const usePdfImport = () => {
  const { accounts } = useAccountStore();

  const [isImporting, setIsImporting] = useState(false);
  const [pdfBlob, setPdfBlob] = useState<string | null>(null);
  const [scannedTransactions, setScannedTransactions] = useState<any[]>([]);
  const [rawAccountInfo, setRawAccountInfo] = useState<any>(null);
  const [loadingStage, setLoadingStage] = useState<'uploading' | 'parsing' | 'ai_analysis' | 'complete'>('uploading');
  const [showLoadingModal, setShowLoadingModal] = useState(false);
  const [importNotice, setImportNotice] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processPdfResponse = (response: any) => {
    const { transactions: rawTxs, accountInfo, extractionQuality } = response.data;

    const parsedAccounts: any[] = [];
    if (accountInfo) {
      const last4 = accountInfo.accountNumber ? accountInfo.accountNumber.slice(-4) : 'XXXX';
      parsedAccounts.push({
        name: `${accountInfo.bankName || 'Bank'} - ${last4} `,
        bankName: accountInfo.bankName || 'Unknown Bank',
        accountNumber: accountInfo.accountNumber,
        balance: String(accountInfo.closingBalance ?? accountInfo.primaryBalance ?? '0'),
        type: 'Savings',
        isPrimary: true,
      });
      if (accountInfo.linkedAccounts && Array.isArray(accountInfo.linkedAccounts)) {
        accountInfo.linkedAccounts.forEach((acc: any) => {
          const lLast4 = acc.accountNumber ? acc.accountNumber.slice(-4) : 'XXXX';
          parsedAccounts.push({
            name: `${acc.name || 'Linked Account'} - ${lLast4} `,
            bankName: accountInfo.bankName,
            accountNumber: acc.accountNumber,
            balance: String(acc.balance ?? '0'),
            type: acc.name?.includes('PPF') ? 'Investment' : 'Savings',
            isLinked: true,
          });
        });
      }
    }

    const mappedTxs = Array.isArray(rawTxs) ? rawTxs.map((tx: any, index: number) => {
      let type = TransactionType.EXPENSE;
      const rawType = tx.type?.toLowerCase() || '';
      if (rawType.includes('deposit') || rawType.includes('credit')) {
        type = TransactionType.INCOME;
      }
      return {
        id: `import_${Date.now()}_${index}`,
        date: normalizeDate(tx.date),
        description: tx.description,
        amount: typeof tx.amount === 'string' ? parseFloat(tx.amount.replace(/,/g, '')) : tx.amount,
        type,
        category: tx.category || 'Other',
        accountId: accounts[0]?.id || '',
      };
    }) : [];

    setScannedTransactions(mappedTxs);
    setRawAccountInfo({ ...accountInfo, parsedAccounts, extractionQuality });
    setLoadingStage('complete');
    setTimeout(() => {
      setShowLoadingModal(false);
      setIsImporting(true);
    }, 500);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      alert('Please upload a valid PDF file.');
      return;
    }

    const url = URL.createObjectURL(file);
    setPdfBlob(url);
    setShowLoadingModal(true);
    setLoadingStage('parsing');

    try {
      const response = await parsePdfFile(file);
      setLoadingStage('ai_analysis');

      if (response?.success && response.data) {
        processPdfResponse(response);
      } else {
        throw new Error('No data found in PDF');
      }
    } catch (error: any) {
      if (error.message === 'PDF_PASSWORD_REQUIRED' || error.message === 'PDF_INVALID_PASSWORD') {
        const password = prompt(
          error.message === 'PDF_INVALID_PASSWORD'
            ? 'Invalid Password. Please try again:'
            : 'This PDF is password protected. Please enter the password:'
        );
        if (password) {
          try {
            const response = await parsePdfFile(file, password);
            if (response?.success && response.data) {
              processPdfResponse(response);
              return;
            }
          } catch {
            alert('Failed to process PDF with provided password.');
            setShowLoadingModal(false);
            setLoadingStage('uploading');
          }
        } else {
          setShowLoadingModal(false);
          setLoadingStage('uploading');
        }
        return;
      }
      alert('Failed to process PDF. Please check the file and try again.');
      setPdfBlob(null);
      setShowLoadingModal(false);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConfirmImport = async (txs: any[]) => {
    const { addTransactionWithExt, transactions: existing } = useTransactionStore.getState();

    // Skip rows already in the ledger (same date, account, type and amount), so importing the same
    // statement twice does nothing. Counted, so two genuinely identical rows in one statement both import.
    const key = (t: any) => `${t.date}|${t.accountId}|${t.type}|${Number(t.amount).toFixed(2)}`;
    const have = new Map<string, number>();
    existing.forEach(t => have.set(key(t), (have.get(key(t)) || 0) + 1));
    let skipped = 0;
    const fresh = txs.filter(tx => {
      const k = key(tx);
      const n = have.get(k) || 0;
      if (n > 0) { have.set(k, n - 1); skipped++; return false; }
      return true;
    });
    setImportNotice(
      skipped > 0
        ? `Imported ${fresh.length} new ${fresh.length === 1 ? 'transaction' : 'transactions'}. Skipped ${skipped} already in your ledger.`
        : `Imported ${fresh.length} ${fresh.length === 1 ? 'transaction' : 'transactions'}.`
    );

    for (const tx of fresh) {
      const meta = tx.metadata || {};
      const cat = (tx.category || '').toLowerCase();
      const id = (typeof tx.id === 'string' && (tx.id.startsWith('pdf_') || tx.id.startsWith('import_')))
        ? crypto.randomUUID() : tx.id;

      const cleanedTx = {
        ...tx,
        id,
        notes: meta && Object.keys(meta).length > 0 ? JSON.stringify(meta) : tx.notes,
      };

      if (cat === 'fuel' && meta.vehicleId) {
        const { metadata, ...rest } = cleanedTx;
        await addTransactionWithExt(rest, {
          vehicleId: meta.vehicleId,
          liters: parseFloat(meta.liters || 0),
          mileage: meta.odometer ? parseFloat(meta.odometer) : undefined,
        });
      } else if ((cat === 'investment' || cat === 'savings') && meta.assetName) {
        const { metadata, ...rest } = cleanedTx;
        await addTransactionWithExt(rest, undefined, {
          investmentType: meta.investmentType || 'Other',
          assetName: meta.assetName,
          quantity: meta.units ? parseFloat(meta.units) : undefined,
          pricePerUnit: undefined,
        });
      } else {
        const { metadata, ...rest } = cleanedTx;
        await addTransactionWithExt(rest);
      }
    }

    setIsImporting(false);
    setPdfBlob(null);
  };

  const cancelImport = () => {
    setIsImporting(false);
    setPdfBlob(null);
  };

  return {
    isImporting,
    pdfBlob,
    scannedTransactions,
    rawAccountInfo,
    loadingStage,
    showLoadingModal,
    fileInputRef,
    handleFileUpload,
    handleConfirmImport,
    cancelImport,
    importNotice,
    clearImportNotice: () => setImportNotice(''),
  };
};
