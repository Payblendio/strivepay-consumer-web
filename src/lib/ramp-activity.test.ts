import {describe,expect,it} from "vitest";
import {destinationAmountSummary,receivedAmount} from "@/components/dashboard-route-copy";
import {rampDetailTrade} from "./ramp-activity";
import {formatFeeAmount,tradeFeeSummary} from "./trade-fees";
const item={id:"ramp",createdAt:"2026-12-31T12:00:00Z",status:"COMPLETE",direction:"FIAT_TO_CRYPTO",fiatCurrency:"EUR",fiatAmount:"100",cryptoAsset:"USDC",cryptoAmount:"99"};
describe("ramp receipt proof",()=>{
  it("does not infer receipt from a legacy completed resource",()=>{
    const trade=rampDetailTrade(item);expect(receivedAmount(trade)).toBeNull();expect(destinationAmountSummary(trade)).toEqual({label:"Received",value:"Not reported"});
  });
  it("uses first-confirmed principal rather than a later resource update or refund",()=>{
    const trade=rampDetailTrade({...item,status:"REFUNDED",fiatAmount:"0",cryptoAmount:"0",settledFiatAmount:"100",settledCryptoAmount:"98.000000000000000001",settlementConfirmedAt:"2026-12-31T12:05:00Z"});
    expect(destinationAmountSummary(trade)).toEqual({label:"Previously received",value:"98.000000000000000001 USDC"});expect(trade.occurredAt).toBe("2026-12-31T12:05:00Z");
    expect(trade.sourceAmount).toBe("100");
  });
  it("labels a pending provider quantity as expected and keeps zero placeholders unknown",()=>{
    expect(destinationAmountSummary(rampDetailTrade({...item,status:"PENDING"}))).toEqual({label:"Expected",value:"99 USDC"});
    expect(destinationAmountSummary(rampDetailTrade({...item,status:"PENDING",cryptoAmount:"0"}))).toEqual({label:"Payout",value:"Pending"});
  });
  it("keeps reported and merchant fees in explicit units without inventing their relationship",()=>{
    const trade=rampDetailTrade({...item,settledCryptoAmount:"98",settlementConfirmedAt:"2026-12-31",reportedFeeAmount:"24",merchantFeeAmount:"16",feeCurrency:"USDT",merchantFeeCurrency:"EUR",providerFeeAmount:"8",totalFeeAmount:"24"});
    expect(trade.feeModel).toBe("UNKNOWN");expect(trade.providerFeeAmount).toBeNull();expect(trade.totalFeeAmount).toBeNull();
    const summary=tradeFeeSummary(trade,true);expect(summary.total).toBeNull();expect(summary.lines.map(formatFeeAmount)).toEqual(["16 EUR","24 USDT"]);
  });
});
