import {DashboardOverview} from "@/components/dashboard-overview";
import {TransactionRealtimeRefresh} from "@/components/transaction-realtime-refresh";
import {activityFeedTrade,validActivityFeed,validActivitySummary} from "@/lib/activity-feed";
import {accountScopeHeaders,backendJson,requireDashboardCustomer,resolveDashboardAccountScope} from "@/lib/dashboard-access";

export default async function Dashboard(){
  const {token,customer}=await requireDashboardCustomer("/dashboard");
  const scope=await resolveDashboardAccountScope(customer);
  const headers=accountScopeHeaders(scope);
  const [feed,summary]=await Promise.all([
    backendJson<unknown>(token,"/v1/activity?page=0&size=5",headers),
    backendJson<unknown>(token,"/v1/activity/summary?days=14",headers),
  ]);
  const value=feed.ok&&validActivityFeed(feed.value)?feed.value:null;
  return <><TransactionRealtimeRefresh scope={scope}/><DashboardOverview trades={value?value.items.map(activityFeedTrade):[]} tradeDataAvailable={value!==null} summary={summary.ok&&validActivitySummary(summary.value)?summary.value:null}/></>;
}
