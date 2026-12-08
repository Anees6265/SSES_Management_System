export const getFacultyCategory = (fac = {}) => {
  const pos = (fac.position || "").toLowerCase();
  const role = (fac.role || "").toLowerCase();

  if (pos.includes("chairman") || role === "chairman") {
    return {
      key: "leadership",
      roleKey: "chairman",
      label: "Chairman",
      badgeLabel: "CHAIRMAN",
      color: "bg-orange-50 text-orange-700 border-orange-200/80",
      accentBg: "from-orange-500 to-amber-500",
      scopeLabel: "College Leadership",
    };
  }
  if (pos.includes("ceo") || role === "ceo") {
    return {
      key: "leadership",
      roleKey: "ceo",
      label: "Chief Executive Officer (CEO)",
      badgeLabel: "CEO",
      color: "bg-orange-50 text-orange-700 border-orange-200/80",
      accentBg: "from-orange-500 to-amber-500",
      scopeLabel: "College Leadership",
    };
  }
  if (role === "superadmin") {
    return {
      key: "superadmin",
      roleKey: "superadmin",
      label: fac.position || "Super Administrator",
      badgeLabel: "SUPER ADMIN",
      color: "bg-orange-50 text-orange-700 border-orange-200/80",
      accentBg: "from-orange-500 to-amber-500",
      scopeLabel: fac.departmentId?.name
        ? `${fac.departmentId.name} Department`
        : "Central Administration / ITEG",
    };
  }
  if (role === "hod" || pos.includes("head of department") || pos.includes("hod")) {
    return {
      key: "hod",
      roleKey: "hod",
      label: "Head of Department (HOD)",
      badgeLabel: "HOD",
      color: "bg-amber-50 text-amber-700 border-amber-200/80",
      accentBg: "from-amber-500 to-orange-500",
      scopeLabel: fac.departmentId?.name
        ? `${fac.departmentId.name} Department`
        : "Department Head",
    };
  }
  if (role === "coordinator" || role === "cordinator" || pos.includes("coordinator")) {
    return {
      key: "coordinator",
      roleKey: "coordinator",
      label: "Academic Coordinator",
      badgeLabel: "COORDINATOR",
      color: "bg-gray-100 text-gray-700 border-gray-200/90",
      accentBg: "from-orange-400 to-amber-500",
      scopeLabel: fac.departmentId?.name
        ? `${fac.departmentId.name} Department`
        : "Academic Coordinator",
    };
  }
  if (role === "placement_officer" || pos.includes("placement")) {
    return {
      key: "placement",
      roleKey: "placement_officer",
      label: "Placement Officer",
      badgeLabel: "PLACEMENT OFFICER",
      color: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
      accentBg: "from-emerald-500 to-emerald-600",
      scopeLabel: "Training & Placement Cell",
    };
  }
  return {
    key: "faculty",
    roleKey: "faculty",
    label: fac.position || "Faculty Member",
    badgeLabel: "FACULTY",
    color: "bg-gray-100 text-gray-700 border-gray-200/90",
    accentBg: "from-orange-500 to-amber-500",
    scopeLabel: fac.departmentId?.name
      ? `${fac.departmentId.name} Department`
      : "Department Faculty",
  };
};
