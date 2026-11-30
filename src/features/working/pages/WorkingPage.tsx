import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  HiClock,
  HiExclamationCircle,
  HiPhone,
  HiRefresh,
} from 'react-icons/hi';
import { SkeletonList } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
import { CopyToClipboardButton } from '@/components/common/CopyToClipboardButton';
import { CallConfirmModal } from '@/features/working/components/CallConfirmModal';
import { CallResultModal } from '@/features/working/components/CallResultModal';
import { RecallbackOrderCard } from '@/features/working/components/RecallbackOrderCard';
import {
  WaitingCustomerCard,
  WaitingCustomerEmpty,
  WaitingCustomerSkeleton,
} from '@/features/working/components/WaitingCustomerCard';
import { useMakeCall } from '@/features/working/hooks/useMakeCall';
import { useMyCustomers } from '@/features/working/hooks/useMyCustomers';
import { useMyOrders } from '@/features/statistics/hooks/useMyOrders';
import {
  MAKE_CALL_STATUS_SUCCESS,
  type MakeCallStatus,
} from '@/features/working/services/call.service';
import { useAuthStore, selectUser } from '@/stores/auth.store';
import {
  buildMyCustomersQueryParams,
  CUSTOMER_TAB_OPTIONS,
  CUSTOMER_TAB_RECALLBACK,
  CUSTOMER_TAB_WAITING,
  isCustomerListTab,
  type CustomerTab,
  type MyCustomersParams,
} from '@/features/working/services/customer.service';
import {
  MY_CUSTOMERS_QUERY_KEY,
  getCallTaskStatusDisplay,
  isCallTaskCallable,
  type CallTask,
  type CallTaskStatus,
} from '@/features/working/types/call-task';
import { MY_ORDERS_QUERY_KEY } from '@/features/statistics/services/my-orders.service';

const cardClass =
  'rounded-2xl border border-slate-100 bg-white px-4 py-3 shadow-xl dark:border-slate-700 dark:bg-slate-800';

const RECALLBACK_ORDERS_PARAMS = {
  status: 'recallback',
  page: 1,
  perPage: 100,
  sort: '-updated_at',
} as const;

const statusIcons: Record<string, typeof HiPhone> = {
  available: HiClock,
  just_upload: HiClock,
  called: HiPhone,
  recall: HiRefresh,
  non_exist: HiExclamationCircle,
  calling: HiPhone,
};

function getStatusIcon(status: CallTaskStatus) {
  return statusIcons[status] ?? HiClock;
}

interface CallModalState {
  customerId: number;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
}

interface ConfirmModalState {
  customerId: number;
  customerName: string;
  status: MakeCallStatus;
}

export function WorkingPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore(selectUser);
  const makeCall = useMakeCall();
  const [activeTab, setActiveTab] = useState<CustomerTab>(CUSTOMER_TAB_WAITING);
  const [loadedTabs, setLoadedTabs] = useState<Set<CustomerTab>>(
    () => new Set([CUSTOMER_TAB_WAITING]),
  );
  const [activeCall, setActiveCall] = useState<number | null>(null);
  const [callModal, setCallModal] = useState<CallModalState | null>(null);
  const [confirmModal, setConfirmModal] = useState<ConfirmModalState | null>(null);
  const [lastSentCallNote, setLastSentCallNote] = useState<string | null>(null);
  const [reloadTabsOnSelect, setReloadTabsOnSelect] = useState(false);

  const isWaitingTab = activeTab === CUSTOMER_TAB_WAITING;
  const isRecallbackTab = activeTab === CUSTOMER_TAB_RECALLBACK;
  const isCustomerTab = isCustomerListTab(activeTab);

  const queryParams: MyCustomersParams = useMemo(
    () => buildMyCustomersQueryParams(activeTab),
    [activeTab],
  );

  const {
    data: tasks = [],
    isLoading,
    isFetching,
    isError,
  } = useMyCustomers(queryParams, {
    enabled: isCustomerTab && loadedTabs.has(activeTab),
  });

  const {
    data: recallbackOrdersData,
    isLoading: isRecallbackLoading,
    isFetching: isRecallbackFetching,
    isError: isRecallbackError,
  } = useMyOrders(RECALLBACK_ORDERS_PARAMS);

  const recallbackOrders = recallbackOrdersData?.data ?? [];
  const recallbackCount = recallbackOrdersData?.meta.total ?? recallbackOrders.length;

  const reloadTab = (tab: CustomerTab) => {
    if (tab === CUSTOMER_TAB_RECALLBACK) {
      void queryClient.invalidateQueries({
        queryKey: [...MY_ORDERS_QUERY_KEY, RECALLBACK_ORDERS_PARAMS],
      });
      return;
    }

    void queryClient.invalidateQueries({
      queryKey: [...MY_CUSTOMERS_QUERY_KEY, buildMyCustomersQueryParams(tab)],
    });
  };

  const handleTabChange = (tab: CustomerTab) => {
    setActiveTab(tab);
    setLoadedTabs((prev) => new Set(prev).add(tab));

    if (reloadTabsOnSelect) {
      reloadTab(tab);
    }
  };

  const handleCallSaved = (status: MakeCallStatus, note?: string) => {
    if (status !== MAKE_CALL_STATUS_SUCCESS) return;

    if (note) {
      setLastSentCallNote(note);
    }

    setReloadTabsOnSelect(true);
    queryClient.removeQueries({ queryKey: MY_CUSTOMERS_QUERY_KEY });
    setLoadedTabs(new Set([activeTab]));
    reloadTab(activeTab);
  };

  const handleSelectStatus = (task: CallTask, status: MakeCallStatus) => {
    if (status === MAKE_CALL_STATUS_SUCCESS) {
      setCallModal({
        customerId: task.id,
        customerName: task.customerName,
        customerPhone: task.phone,
        customerAddress: task.address ?? '',
      });
      return;
    }

    setConfirmModal({
      customerId: task.id,
      customerName: task.customerName,
      status,
    });
  };

  const handleConfirmStatus = () => {
    if (!confirmModal || !user?.id) return;

    makeCall.mutate(
      {
        customer_id: confirmModal.customerId,
        user_id: user.id,
        status: confirmModal.status,
        note: '',
      },
      {
        onSuccess: () => {
          setConfirmModal(null);
        },
      },
    );
  };

  const isTabLoading = isRecallbackTab
    ? isRecallbackLoading || (isRecallbackFetching && recallbackOrders.length === 0)
    : isLoading || (isFetching && tasks.length === 0);

  const handleCall = (task: CallTask) => {
    setActiveCall(task.id);
    window.location.href = `tel:${task.phone}`;
    setTimeout(() => {
      setActiveCall(null);
    }, 1000);
  };

  const waitingTask = tasks[0];
  const isSubmittingCallResult = makeCall.isPending;

  return (
    <>
      <h3 className="mb-3 text-base font-semibold">
        {isWaitingTab
          ? 'Khách hàng tiếp theo'
          : isRecallbackTab
            ? 'Đơn hàng chăm sóc lại'
            : 'Danh sách khách hàng'}
      </h3>

      <div className="mb-4 flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {CUSTOMER_TAB_OPTIONS.map((option) => {
          const isActive = activeTab === option.value;
          const showRecallbackCount = option.value === CUSTOMER_TAB_RECALLBACK;

          return (
            <button
              key={option.value}
              type="button"
              onClick={() => handleTabChange(option.value)}
              className={[
                'inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-primary text-white shadow-xl'
                  : 'bg-slate-100 text-slate-600 active:bg-slate-200 dark:bg-slate-700 dark:text-slate-300 dark:active:bg-slate-600',
              ].join(' ')}
            >
              <span>{option.label}</span>
              {showRecallbackCount && (
                <span
                  className={[
                    'min-w-5 rounded-full px-1.5 py-0.5 text-center text-[11px] font-semibold leading-none',
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-primary/15 text-primary dark:bg-primary/25',
                  ].join(' ')}
                >
                  {recallbackCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {(isError || isRecallbackError) && (
        <div className={`${cardClass} mb-3 text-sm text-danger`}>
          {isRecallbackTab
            ? 'Không thể tải danh sách đơn hàng. Vui lòng thử lại.'
            : 'Không thể tải danh sách khách hàng. Vui lòng thử lại.'}
        </div>
      )}

      {isRecallbackTab ? (
        isTabLoading ? (
          <SkeletonList count={3} />
        ) : recallbackOrders.length === 0 ? (
          <div className={`${cardClass} text-center text-sm text-slate-500 dark:text-slate-400`}>
            Không có đơn hàng chăm sóc lại.
          </div>
        ) : (
          recallbackOrders.map((order) => (
            <RecallbackOrderCard key={order.id} order={order} />
          ))
        )
      ) : isWaitingTab ? (
        isTabLoading ? (
          <WaitingCustomerSkeleton />
        ) : tasks.length === 0 ? (
          <WaitingCustomerEmpty />
        ) : (
          <WaitingCustomerCard
            task={waitingTask}
            isSubmitting={isSubmittingCallResult}
            onSelectStatus={(status) => handleSelectStatus(waitingTask, status)}
          />
        )
      ) : isTabLoading ? (
        <SkeletonList count={3} />
      ) : tasks.length === 0 ? (
        <div className={`${cardClass} text-center text-sm text-slate-500 dark:text-slate-400`}>
          Không có khách hàng trong tab này.
        </div>
      ) : (
        tasks.map((task) => {
          const statusDisplay = getCallTaskStatusDisplay(task.status);
          const StatusIcon = getStatusIcon(task.status);

          return (
            <div key={task.id} className={`${cardClass} mb-3 flex items-center gap-3`}>
              <div className="min-w-0 flex-1">
                <div className="flex items-start gap-2">
                  <StatusIcon
                    size={18}
                    className={`mt-0.5 shrink-0 ${statusDisplay.className}`}
                    aria-label={statusDisplay.label}
                    title={statusDisplay.label}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-semibold">
                      {task.customerName}
                      {task.phone && (
                        <span className="text-sm text-slate-500 dark:text-slate-400">
                          {' '}
                          - {task.phone}
                        </span>
                      )}
                    </div>
                    {task.address && (
                      <div className="mt-1 flex items-center gap-1">
                        <div
                          className="min-w-0 flex-1 text-xs text-slate-500 dark:text-slate-400"
                          title={task.address}
                        >
                          {task.address.length > 60
                            ? `${task.address.slice(0, 60)}...`
                            : task.address}
                        </div>
                        <CopyToClipboardButton
                          text={task.address!}
                          successMessage="Đã sao chép địa chỉ"
                          ariaLabel="Sao chép địa chỉ"
                        />
                      </div>
                    )}
                    {task.note && (
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {task.note}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              {isCallTaskCallable(task.status) && (
                <Button
                  variant="primary"
                  size="sm"
                  loading={activeCall === task.id}
                  onClick={() => handleCall(task)}
                  className="w-auto min-w-12"
                >
                  <HiPhone size={20} />
                </Button>
              )}
            </div>
          );
        })
      )}

      {lastSentCallNote && (
        <section className={`${cardClass} mt-4 p-4`}>
          <div className="mb-2 flex items-start justify-between gap-3">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Thông tin đơn hàng gần nhất
            </h4>
            <CopyToClipboardButton
              text={lastSentCallNote}
              successMessage="Đã sao chép thông tin"
              ariaLabel="Sao chép thông tin đơn gần nhất"
            />
          </div>
          <p className="break-words text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {lastSentCallNote}
          </p>
        </section>
      )}

      <CallResultModal
        open={callModal !== null}
        customerId={callModal?.customerId ?? 0}
        customerName={callModal?.customerName ?? ''}
        customerPhone={callModal?.customerPhone ?? ''}
        customerAddress={callModal?.customerAddress ?? ''}
        onClose={() => setCallModal(null)}
        onSaved={handleCallSaved}
      />

      <CallConfirmModal
        open={confirmModal !== null}
        customerName={confirmModal?.customerName ?? ''}
        status={confirmModal?.status ?? null}
        loading={makeCall.isPending}
        onClose={() => setConfirmModal(null)}
        onConfirm={handleConfirmStatus}
      />
    </>
  );
}
