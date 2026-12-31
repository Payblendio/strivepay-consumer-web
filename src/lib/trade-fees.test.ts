import {describe,expect,it} from "vitest";
import {formatFeeAmount,tradeFeeSummary} from "./trade-fees";

describe("tradeFeeSummary",()=>{
  it("formats padded fees consistently even when their unit is unreported",()=>{
    expect(formatFeeAmount({key:"fee",label:"Fee",amount:"75.000000000000000000",asset:""})).toBe("75 (unit not reported)");
    expect(formatFeeAmount({key:"fee",label:"Fee",amount:"0.000000000000000001",asset:"ETH"})).toBe("0.000000000000000001 ETH");
  });
  it("uses an explicitly declared inclusive fee contract without double counting",()=>{
    // This relationship must be explicit; generic provider fee fields cannot establish it.
    const summary=tradeFeeSummary({
      totalFeeAmount:"24.00",
      merchantFeeAmount:"16.00",
      merchantFeeCurrency:"EUR",
      feeCurrency:"EUR",
      sourceAsset:"EUR",
      destinationAsset:"USDT",
      feeModel:"INCLUSIVE",feesComplete:true,
    },true);
    expect(summary.total).toEqual({key:"total",label:"Total fees",amount:"24.00",asset:"EUR"});
    expect(summary.lines).toEqual([
      {key:"merchant",label:"StrivePay fee",amount:"16.00",asset:"EUR"},
      {key:"provider",label:"Processing fee",amount:"8",asset:"EUR"},
    ]);
  });
  it("does not infer the relationship between a raw reported fee and a merchant share",()=>{
    const summary=tradeFeeSummary({reportedFeeAmount:"24",merchantFeeAmount:"16",merchantFeeCurrency:"EUR",feeCurrency:"EUR",feeModel:"UNKNOWN",feesComplete:false},true);
    expect(summary.total).toBeNull();expect(summary.lines.map(line=>line.label)).toEqual(["StrivePay fee","Reported fee (total not confirmed)"]);
    expect(summary.lines.some(line=>line.label==="Processing fee")).toBe(false);
  });
  it("keeps an explicit provider processing component separate from the reported total",()=>{
    const summary=tradeFeeSummary({providerFeeAmount:"8",totalFeeAmount:"24",merchantFeeAmount:"16",merchantFeeCurrency:"EUR",feeCurrency:"EUR",feeModel:"INCLUSIVE",feesComplete:true},true);
    expect(summary.lines.map(line=>formatFeeAmount(line))).toEqual(["16 EUR","8 EUR"]);expect(summary.total?.amount).toBe("24");
  });

  it("keeps a lone StrivePay component separate from an unreported total",()=>{
    const summary=tradeFeeSummary({
      merchantFeeAmount:"1.5",
      merchantFeeCurrency:"EUR",
      feeCurrency:"EUR",
      sourceAsset:"EUR",
      destinationAsset:"USDC",
    },true);
    expect(summary.total).toBeNull();
    expect(summary.lines).toHaveLength(1);
  });

  it("sums additive conversion fees when currencies match",()=>{
    const summary=tradeFeeSummary({
      merchantFeeAmount:2,
      merchantFeeCurrency:"NGN",
      feeCurrency:"NGN",
      sourceAsset:"NGN",
      destinationAsset:"USDT",
      feeModel:"ADDITIVE",feesComplete:true,
      fees:[
        {feeType:"EXCHANGE",amount:1,assetCode:"NGN"},
        {feeType:"NETWORK",amount:0.5,assetCode:"NGN"},
      ],
    },true);
    expect(summary.total?.amount).toBe("3.5");
    expect(summary.lines).toHaveLength(3);
  });

  it("retains equal amounts from different assets and never guesses units",()=>{
    const summary=tradeFeeSummary({providerFeeAmount:"1",feeCurrency:"EUR",merchantFeeAmount:"1",merchantFeeCurrency:"USDT",fees:[{feeType:"NETWORK",amount:"1",assetCode:"BTC"},{feeType:"EXCHANGE",amount:"2"}],sourceAsset:"EUR",destinationAsset:"USDT"},true);
    expect(summary.lines).toHaveLength(4);expect(summary.total).toBeNull();
    expect(formatFeeAmount(summary.lines[3])).toBe("2 (unit not reported)");
  });
  it("reads the order Fee asset/status contract and keeps unknown costs unknown",()=>{
    const summary=tradeFeeSummary({fees:[{asset:"USD",amount:"2.50",status:"CHARGED"},{asset:"BTC",amount:null,status:"PENDING"},{asset:"USD",amount:"100",status:"REVERSED"}]},true);
    expect(summary.lines).toHaveLength(2);expect(formatFeeAmount(summary.lines[0])).toBe("2.5 USD");expect(formatFeeAmount(summary.lines[1])).toBe("Not reported");expect(summary.total).toBeNull();
  });
  it("does exact decimal fee arithmetic beyond JavaScript integer precision",()=>{
    const summary=tradeFeeSummary({totalFeeAmount:"9007199254740993.00000001",merchantFeeAmount:"9007199254740993",merchantFeeCurrency:"USDT",feeCurrency:"USDT",feeModel:"INCLUSIVE",feesComplete:true},true);
    expect(formatFeeAmount(summary.lines[1])).toBe("0.00000001 USDT");expect(formatFeeAmount(summary.total!)).toBe("9,007,199,254,740,993.00000001 USDT");
  });
});
