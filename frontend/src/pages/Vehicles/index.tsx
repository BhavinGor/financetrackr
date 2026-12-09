import React, { useState } from 'react';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { FuelLog, Vehicle } from '../../types/index';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { Plus, Search, Loader2, Edit2, Trash2 } from 'lucide-react';
import { BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useVehicleStore } from '../../stores/vehicleStore';
import { useTransactionStore } from '../../stores/transactionStore';
import { useAccountStore } from '../../stores/accountStore';
import { formatDate } from '../../utils/format';
import { generateId } from '../../utils/id';

export const VehiclesPage = () => {
    const { vehicles, addVehicle, updateVehicle, deleteVehicle } = useVehicleStore();
    const { fuelLogs, addFuelLog } = useTransactionStore();
    const { accounts } = useAccountStore();
    const [selectedVehicleId, setSelectedVehicleId] = useState<string>(vehicles[0]?.id || '');
    const [showLogForm, setShowLogForm] = useState(false);
    const [showAddVehicleForm, setShowAddVehicleForm] = useState(false);
    const [editingVehicleId, setEditingVehicleId] = useState<string | null>(null);
    const [deleteId, setDeleteId] = useState<string | null>(null);

    // Use Effect to select first vehicle if none selected
    React.useEffect(() => {
        if (!selectedVehicleId && vehicles.length > 0) {
            setSelectedVehicleId(vehicles[0].id);
        }
    }, [vehicles, selectedVehicleId]);

    // Fuel Form State
    const [liters, setLiters] = useState('');
    const [cost, setCost] = useState('');
    const [mileage, setMileage] = useState('');
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);

    // Vehicle Form State
    const [newVehiclePlate, setNewVehiclePlate] = useState('');
    const [newVehicleName, setNewVehicleName] = useState('');
    const [newVehicleType, setNewVehicleType] = useState('');
    const [loadingVehicle, setLoadingVehicle] = useState(false);

    const selectedVehicle = vehicles.find(v => v.id === selectedVehicleId);
    const vehicleLogs = fuelLogs
        .filter(l => l.vehicleId === selectedVehicleId)
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    // --- Handlers ---
    const handleLookupVehicle = async () => {
        if (!newVehiclePlate) return;
        setLoadingVehicle(true);
        await new Promise(resolve => setTimeout(resolve, 1500)); // Mock API
        setNewVehicleName(`Maruti Suzuki Swift (${newVehiclePlate.toUpperCase()})`);
        setNewVehicleType('Hatchback');
        setLoadingVehicle(false);
    };

    const handleAddVehicleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newVehicleName || !newVehiclePlate || !newVehicleType) return;

        if (editingVehicleId) {
            updateVehicle({
                id: editingVehicleId,
                make: newVehicleName.split(' ')[0],
                model: newVehicleName.split(' ')[1] || '',
                year: new Date().getFullYear(),
                licensePlate: newVehiclePlate.toUpperCase(),
                type: newVehicleType,
                name: newVehicleName,
                mileage: 0
            });
        } else {
            const newVehicle: Vehicle = {
                id: generateId('veh'),
                make: newVehicleName.split(' ')[0],
                model: newVehicleName.split(' ')[1] || '',
                year: new Date().getFullYear(),
                licensePlate: newVehiclePlate.toUpperCase(),
                type: newVehicleType,
                name: newVehicleName,
                mileage: 0
            };
            addVehicle(newVehicle);
            setSelectedVehicleId(newVehicle.id);
        }

        setShowAddVehicleForm(false);
        setEditingVehicleId(null);
        setNewVehiclePlate('');
        setNewVehicleName('');
        setNewVehicleType('');
    };

    const handleEditClick = (v: Vehicle) => {
        setEditingVehicleId(v.id);
        setNewVehiclePlate(v.licensePlate);
        setNewVehicleName(v.name);
        setNewVehicleType(v.type || '');
        setShowAddVehicleForm(true);
    }

    const handleAddLogSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedVehicle) return;

        addFuelLog({
            id: `fl_${Date.now()}`,
            vehicleId: selectedVehicle.id,
            date,
            liters: parseFloat(liters),
            cost: parseFloat(cost),
            mileage: parseFloat(mileage)
        }, accounts[0]?.id || '');
        setShowLogForm(false);
        setLiters('');
        setCost('');
        setMileage('');
    };

    // Stats. Distance is measured between odometer readings, so the first fill-up (which no distance
    // precedes) is left out of both the litres and the cost that are divided by it.
    const byOdometer = [...vehicleLogs].sort((a, b) => a.mileage - b.mileage);
    const totalCost = vehicleLogs.reduce((acc, curr) => acc + curr.cost, 0);
    const totalLiters = vehicleLogs.reduce((acc, curr) => acc + curr.liters, 0);
    const distance = byOdometer.length > 1 ? byOdometer[byOdometer.length - 1].mileage - byOdometer[0].mileage : 0;
    const litersForDistance = byOdometer.slice(1).reduce((acc, curr) => acc + curr.liters, 0);
    const costForDistance = byOdometer.slice(1).reduce((acc, curr) => acc + curr.cost, 0);
    const avgEfficiency = distance > 0 && litersForDistance > 0 ? distance / litersForDistance : 0;
    const costPerKm = distance > 0 ? costForDistance / distance : 0;

    const chartData = vehicleLogs.map(log => ({
        date: log.date,
        cost: log.cost,
        efficiency: log.mileage
    }));

    const lastIndex = chartData.length - 1;

    return (
        <div className="space-y-8 animate-in pb-10">

            {/* Header */}
            <div className="flex flex-wrap justify-between items-end gap-4">
                <div>
                    <h1 className="page-title">Vehicles</h1>
                    <p className="page-sub">Manage your vehicles and track fuel.</p>
                </div>
                <Button onClick={() => setShowAddVehicleForm(true)} leftIcon={<Plus size={16} />}>
                    Add vehicle
                </Button>
            </div>

            {/* Vehicle selector */}
            {vehicles.length > 0 && (
                <div className="flex gap-2 overflow-x-auto scrollbar-hide" role="tablist" aria-label="Vehicles">
                    {vehicles.map(v => (
                        <button
                            key={v.id}
                            role="tab"
                            aria-selected={selectedVehicleId === v.id}
                            onClick={() => setSelectedVehicleId(v.id)}
                            className={`px-4 h-9 text-sm font-medium rounded-md whitespace-nowrap transition-colors focus-ring ${selectedVehicleId === v.id
                                ? 'bg-[var(--ink)] text-white'
                                : 'bg-white text-muted-foreground hover:text-foreground border border-[var(--line)]'
                                }`}
                        >
                            {v.name}
                        </button>
                    ))}
                </div>
            )}

            {selectedVehicle ? (
                <>
                    {/* Vehicle summary + key stats */}
                    <Card>
                        <CardContent className="space-y-8">
                            <div className="flex items-start justify-between gap-4">
                                <div>
                                    <h2 className="font-display text-2xl tracking-[-0.01em] text-[var(--text)]">{selectedVehicle.name || `${selectedVehicle.make} ${selectedVehicle.model}`}</h2>
                                    <p className="text-sm text-muted-foreground mt-1">{selectedVehicle.licensePlate}</p>
                                </div>
                                <div className="flex gap-1">
                                    <button onClick={() => handleEditClick(selectedVehicle)} aria-label="Edit vehicle" className="p-2 rounded-md text-muted-foreground hover:bg-[var(--raised)] hover:text-foreground focus-ring"><Edit2 size={16} /></button>
                                    <button onClick={() => setDeleteId(selectedVehicle.id)} aria-label="Delete vehicle" className="p-2 rounded-md text-muted-foreground hover:bg-[#fdecea] hover:text-[var(--negative)] focus-ring"><Trash2 size={16} /></button>
                                </div>
                            </div>
                            <dl className="grid grid-cols-1 sm:grid-cols-3 gap-6 stagger">
                                <div>
                                    <dt className="text-[13px] text-muted-foreground">Total fuel cost</dt>
                                    <dd className="figure text-4xl text-[var(--text)] mt-1">₹{Math.round(totalCost).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</dd>
                                    <p className="text-[13px] text-muted-foreground mt-1">{totalLiters.toFixed(1)} litres</p>
                                </div>
                                <div>
                                    <dt className="text-[13px] text-muted-foreground">Average efficiency</dt>
                                    <dd className={`figure text-4xl mt-1 ${avgEfficiency > 0 ? 'text-data' : 'text-muted-foreground'}`}>{avgEfficiency.toFixed(1)} <span className="text-base text-muted-foreground font-sans">km/L</span></dd>
                                </div>
                                <div>
                                    <dt className="text-[13px] text-muted-foreground">Cost per km</dt>
                                    <dd className={`figure text-4xl mt-1 ${costPerKm > 0 ? 'text-[var(--text)]' : 'text-muted-foreground'}`}>₹{costPerKm.toFixed(1)}</dd>
                                </div>
                            </dl>
                        </CardContent>
                    </Card>

                    {/* Main Content Grid */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                        {/* Logs - Left Col */}
                        <Card className="lg:col-span-1 flex flex-col">
                            <CardHeader>
                                <div className="flex justify-between items-center">
                                    <CardTitle>Fuel log</CardTitle>
                                    <Button variant="ghost" size="sm" onClick={() => setShowLogForm(true)} leftIcon={<Plus size={14} />}>Add entry</Button>
                                </div>
                            </CardHeader>
                            <CardContent className="flex-1 overflow-auto max-h-[500px] px-6 pt-2 pb-4">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="text-[13px] font-normal text-muted-foreground">
                                            <th className="py-2 text-left font-normal">Date</th>
                                            <th className="py-2 text-right font-normal">Cost</th>
                                            <th className="py-2 text-right font-normal">Litres</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[var(--line)] border-t border-[var(--line)]">
                                        {vehicleLogs.length === 0 ? (
                                            <tr><td colSpan={3} className="py-8 text-center text-muted-foreground">No logs yet</td></tr>
                                        ) : (
                                            vehicleLogs.map(log => (
                                                <tr key={log.id}>
                                                    <td className="py-3 text-left">{formatDate(log.date)}</td>
                                                    <td className="py-3 text-right tabular-nums font-medium">₹{log.cost.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</td>
                                                    <td className="py-3 text-right tabular-nums text-muted-foreground">{log.liters}</td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </CardContent>
                        </Card>

                        {/* Chart - Right Col */}
                        <Card className="lg:col-span-2">
                            <CardHeader><CardTitle>Cost history</CardTitle></CardHeader>
                            <CardContent className="h-[300px]">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={chartData}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e3e6eb" />
                                        <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 13, fill: '#646b78' }} />
                                        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 13, fill: '#646b78' }} tickFormatter={(v) => `₹${Number(v).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`} />
                                        <Tooltip
                                            cursor={{ fill: '#f2f4f7' }}
                                            contentStyle={{ borderRadius: '8px', border: '1px solid #e3e6eb', boxShadow: 'none', fontSize: 13 }}
                                        />
                                        <Bar dataKey="cost" radius={[3, 3, 0, 0]} maxBarSize={36}>
                                            {chartData.map((_, i) => (
                                                <Cell key={i} fill={i === lastIndex ? '#1c7c54' : '#c9cdd5'} />
                                            ))}
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            </CardContent>
                        </Card>
                    </div>
                </>
            ) : (
                <div className="text-center py-20 bg-white rounded-lg border border-[var(--line)]">
                    <h3 className="font-display text-xl text-[var(--text)]">No vehicles yet</h3>
                    <p className="text-sm text-muted-foreground mt-1 mb-6">Add a vehicle to start tracking fuel.</p>
                    <Button onClick={() => setShowAddVehicleForm(true)}>Add first vehicle</Button>
                </div>
            )}

            {/* Modal: Add/Edit Vehicle */}
            <Modal isOpen={showAddVehicleForm} onClose={() => setShowAddVehicleForm(false)} title={editingVehicleId ? "Edit vehicle" : "Add vehicle"}>
                <form onSubmit={handleAddVehicleSubmit} className="space-y-4">
                    <div className="flex gap-2">
                        <div className="flex-1 relative">
                            <Input
                                label="License Plate"
                                placeholder="MH12AB1234"
                                value={newVehiclePlate}
                                onChange={e => setNewVehiclePlate(e.target.value)}
                            />
                            <button
                                type="button"
                                onClick={handleLookupVehicle}
                                disabled={loadingVehicle || !newVehiclePlate}
                                aria-label="Look up vehicle" className="absolute right-2 top-[34px] text-muted-foreground hover:text-foreground disabled:opacity-50 focus-ring rounded"
                            >
                                {loadingVehicle ? <Loader2 className="animate-spin" size={18} /> : <Search size={18} />}
                            </button>
                        </div>
                    </div>
                    <Input label="Vehicle Name" placeholder="e.g. Honda City" value={newVehicleName} onChange={e => setNewVehicleName(e.target.value)} />
                    <Input label="Type" placeholder="e.g. Sedan" value={newVehicleType} onChange={e => setNewVehicleType(e.target.value)} />

                    <div className="flex justify-end gap-3 mt-6">
                        <Button variant="secondary" onClick={() => setShowAddVehicleForm(false)}>Cancel</Button>
                        <Button type="submit" variant="primary">Save Vehicle</Button>
                    </div>
                </form>
            </Modal>

            {/* Modal: Add Fuel Log */}
            <Modal isOpen={showLogForm} onClose={() => setShowLogForm(false)} title="Add Fuel Log">
                <form onSubmit={handleAddLogSubmit} className="space-y-4">
                    <Input label="Date" type="date" value={date} onChange={e => setDate(e.target.value)} />
                    <div className="flex gap-4">
                        <Input label="Liters" type="number" step="0.1" value={liters} onChange={e => setLiters(e.target.value)} containerClassName="flex-1" />
                        <Input label="Total Cost (₹)" type="number" value={cost} onChange={e => setCost(e.target.value)} containerClassName="flex-1" />
                    </div>
                    <Input label="Odometer (km)" type="number" value={mileage} onChange={e => setMileage(e.target.value)} />

                    <div className="flex justify-end gap-3 mt-6">
                        <Button variant="secondary" onClick={() => setShowLogForm(false)}>Cancel</Button>
                        <Button type="submit" variant="primary">Save Entry</Button>
                    </div>
                </form>
            </Modal>

            <ConfirmDialog
                isOpen={!!deleteId}
                onClose={() => setDeleteId(null)}
                onConfirm={() => {
                    if (deleteId) {
                        deleteVehicle(deleteId);
                        setDeleteId(null);
                    }
                }}
                title="Delete Vehicle"
                message="Are you sure you want to delete this vehicle? All associated fuel logs will also be deleted."
            />

        </div>
    );
};
