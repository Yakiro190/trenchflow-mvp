import { deriveCautionLevel, scoreDevRisk, scoreHumanFlow } from "@trenchflow/scoring";

describe("scoring stability", () => {
  it("returns stable labels for fixed inputs", () => {
    const human = scoreHumanFlow({
      uniqueBuyers: 640,
      buyerVelocity: 5.4,
      topHolderConcentration: 18,
      bundleConcentration: 9,
      freshWalletRatio: 0.21,
      botRepeatPattern: 0.08,
      liquidityStability: 0.73,
      socialVelocity: 4.2
    });

    const dev = scoreDevRisk({
      previousLaunches: 2,
      rugLikeHistory: 0.18,
      linkedFundingWallets: 1,
      earlySupplyConcentration: 0.2,
      liquidityRemovalBehavior: 0.11,
      repeatedDeployerPattern: 0.14
    });

    expect(human.label).toBe("Elevated");
    expect(dev.label).toBe("Very Low");
  });

  it("derives caution correctly", () => {
    const low = deriveCautionLevel(78, 20, 62);
    const high = deriveCautionLevel(22, 86, 25);

    expect(low.level).toBe("Low");
    expect(high.level).toBe("Extreme");
  });
});
