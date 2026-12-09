/* eslint-disable react-x/use-state */

'use client';

import { useState } from 'react';

import type { AppRouter } from '@/server/api/root';
import type { QueryClient } from '@tanstack/react-query';
import type { inferRouterInputs, inferRouterOutputs } from '@trpc/server';
import type { PropsWithChildren } from 'react';

import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { createTRPCClient, httpBatchStreamLink, loggerLink, routerType } from '@trpc/client';
import { createTRPCContext } from '@trpc/tanstack-react-query';
import SuperJSON from 'superjson';

import { getAppBaseUrl } from '@/lib/utils/shared';
import { createQueryClient } from '@/server/trpc/query-client';

let clientQueryClientSingleton: QueryClient | undefined;
const getQueryClient = () =>
  typeof window === 'undefined'
    ? // server: always make a new query client
      createQueryClient()
    : // browser: use singleton pattern to keep the same query client
      // eslint-disable-next-line sonarjs/no-nested-assignment, unicorn/no-top-level-assignment-in-function
      (clientQueryClientSingleton ??= createQueryClient());

export const {
  TRPCProvider: TRPCContextProvider,
  useTRPC,
  useTRPCClient
} = createTRPCContext({ router: routerType<AppRouter>() });
export type RouterInputs = inferRouterInputs<AppRouter>;
export type RouterOutputs = inferRouterOutputs<AppRouter>;

type TTRPCProvider = Readonly<PropsWithChildren>;

export function TRPCProvider({ children }: TTRPCProvider) {
  const queryClient = getQueryClient();

  const [trpcClient, _] = useState(() =>
    createTRPCClient({
      router: routerType<AppRouter>(),
      links: [
        loggerLink({
          enabled: (op) =>
            process.env.NODE_ENV === 'development' ||
            (op.direction === 'down' && op.result instanceof Error)
        }),
        httpBatchStreamLink({
          transformer: SuperJSON,
          url: getAppBaseUrl() + '/api/trpc',
          headers: () => {
            const headers = new Headers();
            headers.set('x-trpc-source', 'nextjs-react');
            return headers;
          }
        })
      ]
    })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <TRPCContextProvider trpcClient={trpcClient} queryClient={queryClient}>
        {children}
        <ReactQueryDevtools initialIsOpen={false} />
      </TRPCContextProvider>
    </QueryClientProvider>
  );
}
