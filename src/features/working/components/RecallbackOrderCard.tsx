import { CopyToClipboardButton } from '@/components/common/CopyToClipboardButton';
import {
  getOrderAddress,
  getOrderCustomerName,
  getOrderPhone,
  type MyOrder,
} from '@/features/statistics/services/my-orders.service';
import { formatApiDateTime } from '@/utils/datetime';

const cardClass =
  'rounded-2xl border border-slate-100 bg-white px-4 py-3 shadow-xl dark:border-slate-700 dark:bg-slate-800';

interface RecallbackOrderCardProps {
  order: MyOrder;
}

export function RecallbackOrderCard({ order }: RecallbackOrderCardProps) {
  const name = getOrderCustomerName(order);
  const phone = getOrderPhone(order);
  const address = getOrderAddress(order);
  const note = order.note?.trim() || '';
  const updatedAt = formatApiDateTime(order.updated_at);

  return (
    <div className={`${cardClass} mb-3`}>
      <div className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
        {name}
        {phone && phone !== '—' && (
          <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
            {' '}
            - {phone}
          </span>
        )}
      </div>

      {address && (
        <div className="mt-1.5 flex items-start gap-1">
          <div className="min-w-0 flex-1 text-xs text-slate-500 dark:text-slate-400" title={address}>
            {address}
          </div>
          <CopyToClipboardButton
            text={address}
            successMessage="Đã sao chép địa chỉ"
            ariaLabel="Sao chép địa chỉ"
          />
        </div>
      )}

      {note && (
        <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{note}</div>
      )}

      {updatedAt && (
        <div className="mt-2 text-[11px] text-slate-400 dark:text-slate-500">
          Cập nhật: {updatedAt}
        </div>
      )}
    </div>
  );
}
