import {POINT_REDEMPTION_MAX_PERCENT} from './loyalty-arithmetic';

// Illustrations of the existing flexible checkout redemption, not issued coupon tiers.
export function accountRewardExamples(){
 return [200,1000,2000].map(points=>({points,euros:points/100,minEligibleEuros:Math.ceil(points*100/POINT_REDEMPTION_MAX_PERCENT)/100}));
}

// A euro-equivalent milestone, not an eligibility threshold or a reward claim.
export function accountSavingsProgress(points:number){
 const safe=Number.isSafeInteger(points)&&points>=0?points:0;
 const earnedInStep=safe%100;
 return {earnedInStep,pointsToNextEuro:100-earnedInStep};
}
