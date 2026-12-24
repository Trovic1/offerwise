import type { Offer } from "./finance";

// Example offers for a Minnesota student, family income $60,000, majoring in Economics.
// Costs and grants are GradBuddy's own estimates for each school (Plan API v2026.11.09),
// and $5,500 is the federal Direct Loan limit for a first-year dependent student.
export const EXAMPLE_PROFILE = { state: "MN", familyIncome: 60000, major: "Economics", familyPerYear: 0, workPerYear: 0 };

export const EXAMPLE_OFFERS: Omit<Offer, "id">[] = [
  {
    school: "University of Minnesota-Twin Cities",
    collegeId: "174066",
    tuition: 18975,
    housing: 15273,
    other: 3693,
    grants: 24981,
    grantsRenew: true,
    loans: 5500,
  },
  {
    school: "University of Wisconsin-Madison",
    collegeId: "240444",
    tuition: 46410,
    housing: 15569,
    other: 4716,
    grants: 6203,
    grantsRenew: true,
    loans: 5500,
  },
  {
    school: "Carleton College",
    collegeId: "173258",
    tuition: 76826,
    housing: 19611,
    other: 3040,
    grants: 89301,
    grantsRenew: true,
    loans: 5500,
  },
];
