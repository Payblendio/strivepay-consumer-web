import {BuyRoutePage} from "@/components/buy-route-page";
import {TransactionRealtimeRefresh} from "@/components/transaction-realtime-refresh";
import {buyOrdersFromTrades} from "@/components/dashboard-route-copy";
import {activityFeedTrade,validActivityFeed} from "@/lib/activity-feed";
import {accountScopeHeaders,backendJson,requireDashboardCustomer,resolveDashboardAccountScope} from "@/lib/dashboard-access";

export default async function BuyDashboardPage(){
  const {token,customer}=await requireDashboardCustomer("/dashboard/buy");
  const scope=await resolveDashboardAccountScope(customer);
  const headers=accountScopeHeaders(scope);
  const feed=await backendJson<unknown>(token,"/v1/activity?page=0&size=10&direction=BUY",headers);
  const value=feed.ok&&validActivityFeed(feed.value)?feed.value:null;
  return <><TransactionRealtimeRefresh scope={scope}/><BuyRoutePage orders={value?buyOrdersFromTrades(value.items.map(activityFeedTrade)):[]} historyAvailable={value!==null} historyLimited={Boolean(value&&value.total>value.items.length)}/></>;
}
