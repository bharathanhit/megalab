 // Navbar.jsx
import React, { useState } from "react";
import { ChevronDown } from "lucide-react";

const Navbar = () => {
  const [openMenu, setOpenMenu] = useState(null);

  const menus = [
    {
      title: "Front Office",
      options: [
        "Referrers",
        "Registration",
        "Registration Type",
        "Test - Rate Query",
        "Test Status",
        "Patient Query",
        "Prescription Check",
        "Change Payment Mode",
        "Report Printing",
        "Dispatch Entry",
        "Urgent Sample",
        "Test Change",
        "Group Billing",
        "Courier Details",
        "Document Attach",
      ],
    },
    {
      title: "Accounts",
      options: ["Billing", "Payments", "Daily Reports", "Summary"],
    },
    {
      title: "Technical",
      options: ["Sample Entry", "Result Entry", "QC Status"],
    },
    {
      title: "Admin",
      options: ["User Management", "Settings", "Backup"],
    },
    {
      title: "Others",
      options: ["Help", "About", "Contact Support"],
    },
  ];

  return (
    <nav className="w-full bg-gradient-to-r from-blue-700 to-blue-500 text-white shadow-md px-8 py-2 flex items-center justify-between">


      <ul className="flex gap-6 relative">
        {menus.map((menu, index) => (
          <li
            key={index}
            className="relative cursor-pointer"
            onMouseEnter={() => setOpenMenu(index)}
            onMouseLeave={() => setOpenMenu(null)}
          >
            <div className="flex items-center gap-1 font-medium hover:text-yellow-300 transition-all">
              {menu.title}
              <ChevronDown size={16} />
            </div>

            {openMenu === index && (
              <ul className="absolute top-8 left-0 bg-white text-black shadow-lg rounded-md py-2 w-48 animate-fade-in">
                {menu.options.map((opt, i) => (
                  <li
                    key={i}
                    className="px-4 py-2 hover:bg-blue-100 hover:text-blue-700 cursor-pointer"
                  >
                    {opt}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
};

export default Navbar;