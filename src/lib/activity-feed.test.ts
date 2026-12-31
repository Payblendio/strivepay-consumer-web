import {describe,expect,it} from "vitest";
import {destinationAmountSummary,receivedAmount} from "@/components/dashboard-route-copy";
import {activityFeedTrade,validActivityFeed,validActivitySummary} from "./activity-feed";

const item={id:"conversion",kind:"CONVERSION",direction:"CRYPTO_TO_FIAT",status:"PROCESSING",sourceAsset:"BTC",sourceAmount:"0.01",destinationAsset:"EUR",createdAt:"2026-12-31T08:00:00Z"};

describe("canonical activity amounts",()=>{
  it("requires the conversion/funding count distinction before displaying aggregate history",()=>{
    const summary={generatedAt:"2026-12-31T12:00:00Z",days:1,timezone:"UTC",total:2,fundingRequests:1,daily:[{day:"2026-12-31",buy:2,sell:0,fundingRequests:1}]};
    expect(validActivitySummary(summary)).toBe(true);expect(validActivitySummary({...summary,fundingRequests:undefined})).toBe(false);expect(validActivitySummary({...summary,daily:[{day:"2026-12-31",buy:3,sell:0}]})).toBe(false);
  });
  it("keeps a positive unsettled amount expected rather than received",()=>{
    const trade=activityFeedTrade({...item,destinationAmount:"100",amountBasis:"ESTIMATED"});
    expect(receivedAmount(trade)).toBeNull();
    expect(destinationAmountSummary(trade)).toEqual({label:"Expected",value:"100 EUR"});
  });
  it("does not turn a bridge quantity into a fiat receipt when the final payout is unknown",()=>{
    const trade=activityFeedTrade({...item,status:"BAKKT_PAYOUT_PROCESSING",destinationAmount:null,expectedDestinationAmount:null,amountBasis:"UNKNOWN"});
    expect(receivedAmount(trade)).toBeNull();
    expect(destinationAmountSummary(trade)).toEqual({label:"Payout",value:"Pending"});
  });
  it("retains verified historical receipt and the later reversal independently",()=>{
    const trade=activityFeedTrade({...item,status:"REFUNDED",destinationAmount:"98",amountBasis:"ACTUAL",reviewRequired:true});
    expect(destinationAmountSummary(trade)).toEqual({label:"Previously received",value:"98 EUR"});
    expect(trade.reviewRequired).toBe(true);
  });
  it("does not promote an unverified legacy completed amount",()=>{
    const trade=activityFeedTrade({...item,status:"COMPLETED",destinationAmount:null,amountBasis:"UNKNOWN"});
    expect(receivedAmount(trade)).toBeNull();
    expect(destinationAmountSummary(trade)).toEqual({label:"Received",value:"Not reported"});
  });
  it("requires explicit actual evidence and never relabels UNKNOWN bridge units as a fiat estimate",()=>{
    expect(receivedAmount(activityFeedTrade({...item,status:"COMPLETED",destinationAmount:"98"}))).toBeNull();
    const unknown=activityFeedTrade({...item,destinationAmount:"100",amountBasis:"UNKNOWN"});
    expect(unknown.quotedDestinationAmount).toBeUndefined();expect(receivedAmount(unknown)).toBeNull();
  });
  it("rejects malformed history envelopes instead of showing a confirmed empty result",()=>{
    expect(validActivityFeed({page:0,size:10,total:1,items:[item]})).toBe(true);
    expect(validActivityFeed({page:0,size:10,total:0,items:null})).toBe(false);
    expect(validActivityFeed({page:0,size:10,total:"1",items:[item]})).toBe(false);
    expect(validActivityFeed({page:0,size:10,total:1,items:[{}]})).toBe(false);
  });
});
