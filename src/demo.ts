import type { Table } from "./core/model";

export const demoTables: [Table, Table] = [
  {
    name: "january-registrations.csv",
    sheet: "CSV",
    warnings: [],
    headers: ["Student ID", "Full Name", "Date of Birth", "Email", "City"],
    rows: [
      ["00101", "Amina Ali", "2002-04-03", "amina@example.org", "Gilgit"],
      ["00102", "Hassan Khan", "2001-06-15", "hassan@example.org", "Hunza"],
      ["00103", "Sana Ahmed", "2003-02-18", "", "Skardu"],
      ["00104", "Zain Abbas", "2002-11-07", "zain@example.org", "Gilgit"],
    ],
  },
  {
    name: "february-registrations.csv",
    sheet: "CSV",
    warnings: [],
    headers: [
      "Registration No",
      "Student Name",
      "DOB",
      "Email Address",
      "Town",
      "Programme",
    ],
    rows: [
      [
        "00105",
        "Mariam Noor",
        "03/04/2002",
        "mariam@example.org",
        "Hunza",
        "Computer Science",
      ],
      [
        "00106",
        "  Bilal Shah  ",
        "15/06/2001",
        "bilal@example.org",
        "Gilgit",
        "Mathematics",
      ],
      ["00107", "Iqra Hassan", "29/02/2003", "", "Skardu", "Computer Science"],
      [
        "00108",
        "Usman Ali",
        "20/09/2002",
        "usman@example.org",
        "Ghizer",
        "Mathematics",
      ],
    ],
  },
];
