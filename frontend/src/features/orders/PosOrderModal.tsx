import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { useBranches } from '@/hooks/useBranches';
import { useCreatePosOrder } from '@/hooks/useCart';
import { useMoney } from '@/hooks/useMoney';
import { Dialog } from '@/components/dashboard/ui/Dialog';
import { Button } from '@/components/dashboard/ui/Button';
import { Alert } from '@/components/dashboard/ui/Alert';
import { Badge } from '@/components/dashboard/ui/Badge';
import { FormField, Input, Select } from '@/components/dashboard/ui/Field';
import { useToast } from '@/components/dashboard/ui/toast-context';
import { SaleItemsEditor } from '@/features/sales/components/SaleItemsEditor';
import { isSaleDraftValid, saleDraftTotal } from '@/features/sales/saleDraft';
import type { SaleDraftItem } from '@/types/orders';
import type { PaymentMethod } from '@/services/cart.api';
import { describeOperationError } from '@/utils/operationErrors';

interface PaymentLine { id: string; method: PaymentMethod; amount: string; reference: string; }

const newLine = (method: PaymentMethod = 'CASH', amount = ''): PaymentLine => ({
  id: crypto.randomUUID(), method, amount, reference: '',
});

export function PosOrderModal({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const toast = useToast();
  const { format } = useMoney();
  const user = useAuthStore((s) => s.user);
  const tenantId = user?.tenantId ?? '';
  const lockedBranchId = user?.branchId ?? '';
  const branchesQuery = useBranches();
  const branches = (branchesQuery.data ?? []).filter((b) => b.active);
  const createPos = useCreatePosOrder();

  const [branchId, setBranchId] = useState(lockedBranchId);
  const [items, setItems] = useState<SaleDraftItem[]>([]);
  const [payments, setPayments] = useState<PaymentLine[]>([newLine()]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [error, setError] = useState<string | null>(null);

  const total = saleDraftTotal(items);
  const paid = Math.round(payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0) * 100) / 100;
  const remaining = Math.round((total - paid) * 100) / 100;
  const exactMatch = total > 0 && Math.round(total * 100) === Math.round(paid * 100);
  const canSubmit = Boolean(branchId) && isSaleDraftValid(items) && payments.length > 0 && payments.every((p) => Number(p.amount) > 0) && exactMatch && !createPos.isPending;

  const submit = async () => {
    if (!canSubmit) return;
    setError(null);
    try {
      const order = await createPos.mutateAsync({
        tenantId,
        payload: {
          branchId,
          customerName: customerName.trim() || undefined,
          customerPhone: customerPhone.trim() || undefined,
          items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
          payments: payments.map((p) => ({
            method: p.method,
            amount: Number(p.amount),
            reference: p.reference.trim() || null,
          })),
        },
      });
      toast.success('Venta POS registrada', 'El stock se descontó y la orden quedó pagada.');
      onClose();
      navigate(`/orders/${order.id}`);
    } catch (err) {
      const msg = describeOperationError(err, 'No se pudo registrar la venta POS.');
      setError(msg);
      toast.error('No se pudo registrar la venta POS', msg);
    }
  };

  return (
    <Dialog
      onClose={onClose}
      title="Nueva venta POS"
      description="Cobro rápido con pagos mixtos. La suma debe cubrir exactamente el total."
      size="xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={createPos.isPending}>Cancelar</Button>
          <Button onClick={() => void submit()} loading={createPos.isPending} disabled={!canSubmit}>
            {createPos.isPending ? 'Registrando...' : 'Confirmar venta POS'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <Alert variant="error" title="No se pudo registrar la venta">{error}</Alert>}

        <div className="grid gap-3 sm:grid-cols-3">
          <FormField label="Sucursal" htmlFor="pos-branch" required>
            <Select id="pos-branch" value={branchId} onChange={(e) => { setBranchId(e.target.value); setItems([]); }} disabled={Boolean(lockedBranchId) || createPos.isPending}>
              <option value="">Seleccionar sucursal</option>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </Select>
          </FormField>
          <FormField label="Cliente" htmlFor="pos-customer" hint="Opcional">
            <Input id="pos-customer" value={customerName} onChange={(e) => setCustomerName(e.target.value)} disabled={createPos.isPending} />
          </FormField>
          <FormField label="Teléfono" htmlFor="pos-phone" hint="Opcional">
            <Input id="pos-phone" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} disabled={createPos.isPending} />
          </FormField>
        </div>

        {branchId ? (
          <SaleItemsEditor key={branchId} branchId={branchId} items={items} onChange={setItems} disabled={createPos.isPending} />
        ) : (
          <Alert variant="info">Seleccioná una sucursal para cargar productos.</Alert>
        )}

        <div className="rounded-xl border border-zinc-200 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-zinc-900">Cobro</h3>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Badge variant="neutral">Total {format(total)}</Badge>
              <Badge variant={paid > 0 ? 'info' : 'neutral'}>Cobrado {format(paid)}</Badge>
              <Badge variant={remaining === 0 && total > 0 ? 'success' : remaining < 0 ? 'danger' : 'warning'}>
                {remaining > 0 ? `Restante ${format(remaining)}` : remaining < 0 ? `Excedido ${format(Math.abs(remaining))}` : 'Cobro exacto'}
              </Badge>
            </div>
          </div>
          {payments.map((line) => (
            <div key={line.id} className="grid gap-2 sm:grid-cols-[150px_150px_1fr_auto]">
              <Select aria-label="Método de pago" value={line.method} onChange={(e) => setPayments((cur) => cur.map((p) => p.id === line.id ? { ...p, method: e.target.value as PaymentMethod } : p))}>
                <option value="CASH">Efectivo</option>
                <option value="TRANSFER">Transferencia</option>
                <option value="CARD">Tarjeta</option>
                <option value="QR_GATEWAY">QR pasarela</option>
                <option value="OTHER">Otro</option>
              </Select>
              <Input aria-label="Importe del pago" type="number" min="0" step="0.01" placeholder="Importe" value={line.amount} onChange={(e) => setPayments((cur) => cur.map((p) => p.id === line.id ? { ...p, amount: e.target.value } : p))} />
              <Input aria-label="Referencia del pago" placeholder="Referencia (opcional)" value={line.reference} onChange={(e) => setPayments((cur) => cur.map((p) => p.id === line.id ? { ...p, reference: e.target.value } : p))} />
              <Button variant="ghost" size="icon" aria-label="Quitar pago" onClick={() => setPayments((cur) => cur.length > 1 ? cur.filter((p) => p.id !== line.id) : cur)} disabled={payments.length === 1}>
                <Trash2 size={15} />
              </Button>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setPayments((cur) => [...cur, newLine('TRANSFER', remaining > 0 ? String(remaining) : '')])} disabled={createPos.isPending}>
              <Plus size={14} /> Agregar método
            </Button>
            {remaining > 0 && (
              <Button variant="ghost" size="sm" onClick={() => setPayments((cur) => cur.map((p, i) => i === 0 ? { ...p, amount: String(remaining + (Number(p.amount) || 0)) } : p))}>
                Cubrir restante
              </Button>
            )}
          </div>
        </div>
      </div>
    </Dialog>
  );
}
