export const email = "nirakarsahoo77@gmail.com";
export const linkedin = "https://www.linkedin.com/in/nirakar-sahoo-b3b45125b";
export const resume = "/Nirakar-Sahoo.pdf";

export const sections = [
  "Overview",
  "Experience",
  "Expertise",
  "Credentials",
  "Contact",
];

// The first four physical keys select these readouts. The last steps forward.
export const metrics = [
  {
    value: "1,000+",
    label: "Employees supported",
    note: "Primary HR contact for employees across shifts at Amazon.",
  },
  {
    value: "140",
    label: "MyHR cases per day",
    note: "Daily average in centralized timekeeping at Quess Corp.",
  },
  {
    value: "98%+",
    label: "Payroll accuracy",
    note: "Time and attendance for 500+ employees at Amazon.",
  },
  {
    value: "25%",
    label: "Fewer payroll errors",
    note: "Weekly audits covered 300+ timecard exceptions.",
  },
];

export const roles = [
  {
    period: "Feb 2024 – Nov 2026",
    title: "Centralized Time Keeping Service Associate",
    company: "Quess Corp Limited · Supporting Amazon Transportation Services",
    work: [
      "Managed time and attendance for 500+ employees and resolved timecard issues before payroll deadlines, maintaining at least 98% accuracy.",
      "Handled an average of 140 MyHR cases a day and closed at least 95% of monthly SIM tickets within 24 hours.",
      "Onboarded 50+ hires each month through the HR information system and cut onboarding time by 20%.",
    ],
  },
  {
    period: "Apr 2021 – Feb 2024",
    title: "HRRC Coordinator",
    company: "Amazon Fulfillment Center",
    work: [
      "Served as the main HR contact for 1,000+ employees across shifts. Worked with site leaders to cut the average time to resolve a query from 48 to 24 hours.",
      "Audited 300+ timecard exceptions each week with payroll colleagues, reducing payroll errors by 25%.",
      "Reported attendance, headcount and policy issues to leadership. Tracking repeat violations helped reduce them by 30% over a year.",
    ],
  },
  {
    period: "Aug 2019 – Apr 2021",
    title: "Assistant Manager, Human Resources",
    company: "Amazon Transportation Services",
    work: [
      "Managed onboarding, employee relations and exits for 200+ employees across delivery stations.",
      "Designed onboarding programs that prepared 95% of hires for their first day and reduced early attrition by 15%.",
      "Planned staffing and shift schedules for peak delivery periods, cutting overtime costs by 10%.",
    ],
  },
  {
    period: "Jul 2014 – Aug 2019",
    title: "Station Supervisor",
    company: "Amazon Last Mile Delivery Operations",
    work: [
      "Supervised 50+ associates handling over 2,000 packages daily. At least 97% of deliveries arrived on time.",
      "Trained 30+ new associates in operating procedures and safety, reducing delivery defects by 20%.",
      "Ran daily inventory audits and maintained shipment accuracy of at least 99%.",
    ],
  },
];

export const expertise = [
  [
    "Employee relations",
    "I help employees understand policies, resolve grievances and work with managers to act on employee feedback.",
    "Voice of Associate · MyHR",
  ],
  [
    "Time & attendance",
    "I check timecards against shift records and work with payroll teams to correct missed punches and attendance discrepancies.",
    "MyTime · Timecard audits",
  ],
  [
    "HR service delivery",
    "I manage onboarding, exits and helpdesk requests, tracking each case against its resolution deadline.",
    "HRIS · SIM ticketing",
  ],
  [
    "Workforce planning",
    "I use headcount and attendance reports to identify staffing gaps, plan shifts and control peak-season overtime.",
    "HR MIS reporting · Microsoft Office",
  ],
];

export const credentials = [
  ["Education", [["Bachelor of Arts", "North Odisha University"]]],
  [
    "Certifications & training",
    [
      ["HR Policy Training", "Aug 2026"],
      ["HR Management Certification", "Mar 2026"],
      ["Amazon Security Awareness Training", "2023 – 2026"],
      ["UDAAN Leadership Development Program", "2017"],
      ["Fire Fighting and First Aid Certification", "2015"],
    ],
  ],
  [
    "Recognition",
    [
      ["Leading by Example Award", "2018"],
      ["Extra Mile Award", "2016"],
      ["Delivery Smile Award", "2015"],
      ["Master Blaster Award", "2014, 2015"],
      ["Reliable Soldier Award", "2014 – 2016"],
    ],
  ],
  ["Languages", [["English, Hindi, Odia and Kannada", ""]]],
] as const;
