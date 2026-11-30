import { useQuery, type UseQueryOptions } from '@tanstack/react-query';
import type { PaginatedResponse } from '@/types';
import {
  MY_ORDERS_QUERY_KEY,
  myOrdersService,
  type MyOrder,
  type MyOrdersParams,
} from '@/features/statistics/services/my-orders.service';

type UseMyOrdersOptions = Pick<
  UseQueryOptions<PaginatedResponse<MyOrder>>,
  'enabled'
>;

export function useMyOrders(params: MyOrdersParams, options?: UseMyOrdersOptions) {
  return useQuery({
    queryKey: [...MY_ORDERS_QUERY_KEY, params],
    queryFn: () => myOrdersService.getMyOrders(params),
    placeholderData: (previous) => previous,
    enabled: options?.enabled ?? true,
  });
}
