/* eslint-disable react/prop-types */
import { useState, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  MdSearch,
  MdLocationOn,
  MdCalendarToday,
  MdClose,
  MdOpenInNew,
  MdDesignServices,
  MdCheckCircle,
} from "react-icons/md";
import Header from "../../shared/sidebar/Header";
import Avatar from "../../shared/Avatar";
import EmptyState from "../../shared/empty-state/EmptyState";
import Loader from "../../shared/loader/Loader";
import Pagination from "../../shared/pagination/Pagination";
import TableDownloadDropdown from "../../shared/table/TableDownloadDropdown";
import SelectDropdown from "../../shared/form-fields/SelectDropdown";
import ActiveFilterChips from "../../shared/search-export/ActiveFilterChips";
import {
  useGetNewPlacedStudentsQuery,
  useGetAllDepartmentsQuery,
  useGetAllCompaniesQuery,
} from "../../../redux/api/authApi";
import { formatSalaryLPA, getSalaryInLPA } from "../../../utils/salaryHelpers";

/* ─── Company Logo / Avatar Tile ─────────────────────────── */
const CompanyLogo = ({ companyName, logoUrl, size = "w-9 h-9" }) => {
  const [imgError, setImgError] = useState(false);
  const name = companyName || "Company";
  const initial = name.trim() ? name.trim().charAt(0).toUpperCase() : "C";

  if (logoUrl && !imgError) {
    return (
      <div
        className={`${size} rounded-xl bg-white border border-slate-200/90 shadow-2xs p-1 flex items-center justify-center shrink-0 overflow-hidden`}
        title={name}
      >
        <img
          src={logoUrl}
          alt={name}
          onError={() => setImgError(true)}
          className="w-full h-full object-contain object-center"
          loading="lazy"
        />
      </div>
    );
  }

  return (
    <div
      className={`${size} rounded-xl bg-gradient-to-br from-orange-50 via-amber-50 to-orange-100 text-orange-700 border border-orange-200/80 flex items-center justify-center font-black text-xs shadow-2xs shrink-0 select-none`}
      title={name}
    >
      {initial}
    </div>
  );
};

/* ─── Main Component ──────────────────────────────────────── */
const PlacedStudentsList = () => {
  const navigate = useNavigate();

  const { data: placedRes, isLoading } = useGetNewPlacedStudentsQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  const { data: departmentsData } = useGetAllDepartmentsQuery();
  const { data: companiesData } = useGetAllCompaniesQuery();

  const students = useMemo(() => placedRes?.data || [], [placedRes]);
  const departments = useMemo(() => {
    return (
      departmentsData?.data ||
      departmentsData?.departments ||
      (Array.isArray(departmentsData) ? departmentsData : [])
    );
  }, [departmentsData]);

  // Company logo lookup map
  const companyMap = useMemo(() => {
    const map = {};
    const list = companiesData?.data || companiesData || [];
    if (Array.isArray(list)) {
      list.forEach((c) => {
        if (c.companyName) {
          map[c.companyName.toLowerCase().trim()] = c;
        }
      });
    }
    return map;
  }, [companiesData]);

  const getCompanyLogo = (student) => {
    const placed = student?.placedInfo || {};
    const rawName = (placed.companyName || "").toLowerCase().trim();
    const refObj = typeof placed.companyRef === "object" ? placed.companyRef : null;
    return refObj?.companyLogo || companyMap[rawName]?.companyLogo || "";
  };

  const isUiuxStudent = (s) => {
    if (Boolean(s?.isUIUX)) return true;
    const subDeptName = String(s?.subDepartmentId?.name || "").toLowerCase();
    const deptName = String(
      s?.subDepartmentId?.departmentId?.name || s?.departmentName || s?.department || ""
    ).toLowerCase();
    const tech = String(s?.technology || s?.techno || s?.track || "").toLowerCase();
    return (
      subDeptName.includes("ui/ux") ||
      subDeptName.includes("uiux") ||
      deptName.includes("ui/ux") ||
      deptName.includes("uiux") ||
      tech === "ui/ux" ||
      tech === "uiux"
    );
  };

  // Department dropdown options (including UI/UX)
  const departmentOptions = useMemo(() => {
    const list = [{ value: "all", label: "All Departments" }];
    let hasUiuxOption = false;
    departments.forEach((dept) => {
      if (dept && (dept.name || dept.departmentName)) {
        const label = dept.name || dept.departmentName;
        const lower = String(label).toLowerCase();
        if (lower.includes("ui/ux") || lower.includes("uiux")) {
          hasUiuxOption = true;
        }
        list.push({
          value: String(dept._id || dept.id),
          label,
        });
      }
    });
    if (!hasUiuxOption) {
      list.push({ value: "uiux", label: "UI/UX" });
    }
    return list;
  }, [departments]);

  // Company dropdown options
  const companyOptions = useMemo(() => {
    const set = new Set();
    students.forEach((s) => {
      if (s.placedInfo?.companyName) set.add(s.placedInfo.companyName.trim());
    });
    return [
      { value: "all", label: "All Companies" },
      ...Array.from(set)
        .sort()
        .map((c) => ({ value: c, label: c })),
    ];
  }, [students]);

  // State
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedDept, setSelectedDept] = useState("all");
  const [selectedCompany, setSelectedCompany] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);

  // Filtered students
  const filteredStudents = useMemo(() => {
    const selectedDeptObj = departments.find((d) => String(d._id || d.id) === String(selectedDept));
    const selectedDeptName = (selectedDeptObj?.name || selectedDeptObj?.departmentName || "")
      .toLowerCase()
      .trim();
    const selectedDeptIsUiux =
      selectedDept === "uiux" ||
      selectedDeptName.includes("ui/ux") ||
      selectedDeptName.includes("uiux");

    return students.filter((s) => {
      const placed = s.placedInfo || {};
      const searchStr = [
        s.firstName,
        s.lastName,
        s.email,
        s.studentMobile,
        s.prkey,
        s.course,
        placed.companyName,
        placed.jobProfile,
        placed.location,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesSearch = !searchTerm.trim() || searchStr.includes(searchTerm.toLowerCase().trim());

      const studentDeptId = String(
        s.subDepartmentId?.departmentId?._id ||
          s.subDepartmentId?.departmentId ||
          s.departmentId?._id ||
          s.departmentId ||
          ""
      );
      const studentDeptName = (
        s.subDepartmentId?.departmentId?.name ||
        s.departmentName ||
        s.department ||
        ""
      )
        .toLowerCase()
        .trim();

      const matchesDept =
        selectedDept === "all" ||
        (selectedDeptIsUiux && isUiuxStudent(s)) ||
        studentDeptId === String(selectedDept) ||
        (selectedDeptName && studentDeptName === selectedDeptName);

      const matchesCompany =
        selectedCompany === "all" ||
        (placed.companyName || "").toLowerCase().trim() === selectedCompany.toLowerCase().trim();

      return matchesSearch && matchesDept && matchesCompany;
    });
  }, [students, searchTerm, selectedDept, selectedCompany, departments]);

  // Reset selection when filters change
  useEffect(() => {
    setSelectedStudentIds([]);
  }, [searchTerm, selectedDept, selectedCompany]);

  // Pagination
  const totalPages = Math.ceil(filteredStudents.length / pageSize) || 1;
  const paginatedStudents = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredStudents.slice(start, start + pageSize);
  }, [filteredStudents, currentPage, pageSize]);

  // Selection helpers
  const allIds = useMemo(() => filteredStudents.map((s) => s._id).filter(Boolean), [filteredStudents]);
  const isAllSelected = allIds.length > 0 && allIds.every((id) => selectedStudentIds.includes(id));

  const toggleSelectAll = () => {
    setSelectedStudentIds(isAllSelected ? [] : allIds);
  };

  const toggleSelectStudent = (id) => {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const getSelectedOrAll = () => {
    if (selectedStudentIds.length === 0) return filteredStudents;
    const set = new Set(selectedStudentIds);
    return filteredStudents.filter((s) => set.has(s._id));
  };

  // Excel export
  const handleDownloadExcel = () => {
    const list = getSelectedOrAll();
    if (list.length === 0) {
      toast.warning("No data to export");
      return;
    }

    const rows = list.map((s, idx) => {
      const p = s.placedInfo || {};
      return {
        "S.No": idx + 1,
        "Student Name": `${s.firstName || ""} ${s.lastName || ""}`.trim(),
        "PR Key": s.prkey || "—",
        Course: s.course || "—",
        Department: s.subDepartmentId?.departmentId?.name || s.subDepartmentId?.name || "—",
        Level: s.currentLevelName || "—",
        Company: p.companyName || "—",
        "Job Profile": p.jobProfile || "—",
        Package: formatSalaryLPA(p.salary),
        "Job Type": p.jobType || "Full-Time",
        Location: p.location || "—",
        "Joining Date": p.joiningDate
          ? new Date(p.joiningDate).toLocaleDateString("en-IN")
          : "—",
        Email: s.email || "—",
        Phone: s.studentMobile || "—",
        "2FA Status": s.twoFactorEnabled === true ? "On" : "Off",
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Placed_Students");
    const countLabel =
      selectedStudentIds.length > 0
        ? `${selectedStudentIds.length}_Selected`
        : `All_${list.length}`;
    XLSX.writeFile(workbook, `Placed_Students_${countLabel}_${Date.now()}.xlsx`);
    toast.success(`Excel report downloaded (${list.length} students)!`);
  };

  // PDF export
  const handleDownloadPDF = () => {
    const list = getSelectedOrAll();
    if (list.length === 0) {
      toast.warning("No data to export");
      return;
    }

    const doc = new jsPDF({ orientation: "landscape" });
    doc.setFontSize(16);
    doc.text("SSES - Placed Students Report", 14, 15);
    doc.setFontSize(10);
    doc.text(
      `Generated on: ${new Date().toLocaleDateString("en-IN")} | ${
        selectedStudentIds.length > 0
          ? `Selected Students: ${list.length}`
          : `Total Placed: ${list.length}`
      }`,
      14,
      22
    );

    const headers = [
      ["#", "Student Name", "Course", "Department", "Company", "Role", "Package", "Type", "Location", "2FA"],
    ];
    const data = list.map((s, i) => {
      const p = s.placedInfo || {};
      return [
        i + 1,
        `${s.firstName || ""} ${s.lastName || ""}`.trim(),
        s.course || "—",
        s.subDepartmentId?.departmentId?.name || s.subDepartmentId?.name || "—",
        p.companyName || "—",
        p.jobProfile || "—",
        formatSalaryLPA(p.salary),
        p.jobType || "Full-Time",
        p.location || "—",
        s.twoFactorEnabled === true ? "On" : "Off",
      ];
    });

    autoTable(doc, {
      startY: 28,
      head: headers,
      body: data,
      styles: { fontSize: 8 },
      headStyles: { fillColor: [249, 115, 22] },
    });

    const countLabel =
      selectedStudentIds.length > 0
        ? `${selectedStudentIds.length}_Selected`
        : `All_${list.length}`;
    doc.save(`Placed_Students_${countLabel}_${Date.now()}.pdf`);
    toast.success(`PDF report downloaded (${list.length} students)!`);
  };

  const hasActiveFilters =
    Boolean(searchTerm.trim()) || selectedDept !== "all" || selectedCompany !== "all";

  const resetFilters = () => {
    setSearchTerm("");
    setSelectedDept("all");
    setSelectedCompany("all");
    setCurrentPage(1);
  };

  const activeChips = useMemo(() => {
    const chips = [];
    if (selectedDept !== "all") {
      const deptObj = departments.find((d) => String(d._id || d.id) === String(selectedDept));
      chips.push({
        key: "selectedDept",
        label: "Department",
        value: selectedDept,
        displayValue:
          selectedDept === "uiux"
            ? "UI/UX"
            : deptObj?.name || deptObj?.departmentName || selectedDept,
        onRemove: () => {
          setSelectedDept("all");
          setCurrentPage(1);
        },
      });
    }
    if (selectedCompany !== "all") {
      chips.push({
        key: "selectedCompany",
        label: "Company",
        value: selectedCompany,
        displayValue: selectedCompany,
        onRemove: () => {
          setSelectedCompany("all");
          setCurrentPage(1);
        },
      });
    }
    if (searchTerm.trim()) {
      chips.push({
        key: "searchTerm",
        label: "Search",
        value: searchTerm,
        displayValue: `"${searchTerm}"`,
        onRemove: () => {
          setSearchTerm("");
          setCurrentPage(1);
        },
      });
    }
    return chips;
  }, [selectedDept, selectedCompany, searchTerm, departments]);

  return (
    <div className="bg-slate-50 min-h-screen pb-16">
      <Header
        title="Placed Students"
        badge={`${students.length} Placed`}
        breadcrumbs={[
          { label: "Placements", path: "/placements/dashboard" },
          { label: "Placed Students" },
        ]}
      />

      <div className="p-3.5 sm:p-5 lg:p-6 space-y-4 sm:space-y-6 max-w-[1600px] mx-auto">
        {/* Control Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white border border-slate-200/80 p-3 sm:p-4 rounded-xl sm:rounded-2xl shadow-2xs">
          <div className="relative flex-1 max-w-full md:max-w-md">
            <MdSearch
              size={18}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              placeholder="Search by student name, PR key, company, role, course..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-9 pr-8 h-10 text-xs sm:text-sm font-semibold border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 bg-slate-50/50 hover:bg-white text-slate-800 placeholder-slate-400 transition shadow-2xs"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setCurrentPage(1);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                title="Clear Search"
              >
                <MdClose size={16} />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-full sm:w-48">
              <SelectDropdown
                value={selectedDept}
                onChange={(val) => {
                  setSelectedDept(val);
                  setCurrentPage(1);
                }}
                options={departmentOptions}
                placeholder="All Departments"
                className="w-full"
                buttonClassName="h-10 w-full flex items-center justify-between gap-1.5 px-3 border border-slate-200 bg-white rounded-xl text-xs text-slate-700 font-semibold shadow-2xs hover:border-orange-500 cursor-pointer"
                menuClassName="w-full min-w-[200px] z-50 shadow-xl border border-slate-100 rounded-xl max-h-64"
              />
            </div>

            <div className="w-full sm:w-48">
              <SelectDropdown
                value={selectedCompany}
                onChange={(val) => {
                  setSelectedCompany(val);
                  setCurrentPage(1);
                }}
                options={companyOptions}
                placeholder="All Companies"
                className="w-full"
                buttonClassName="h-10 w-full flex items-center justify-between gap-1.5 px-3 border border-slate-200 bg-white rounded-xl text-xs text-slate-700 font-semibold shadow-2xs hover:border-orange-500 cursor-pointer"
                menuClassName="w-full min-w-[200px] z-50 shadow-xl border border-slate-100 rounded-xl max-h-64"
              />
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="h-10 px-3 bg-orange-50 hover:bg-orange-100 text-orange-600 border border-orange-200 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer shrink-0"
              >
                <MdClose size={15} /> Reset
              </button>
            )}

            {selectedStudentIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedStudentIds([])}
                className="h-10 px-3 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <span>{selectedStudentIds.length} Selected</span>
                <MdClose size={14} className="text-amber-600" />
              </button>
            )}

            <TableDownloadDropdown
              count={selectedStudentIds.length}
              total={filteredStudents.length}
              onDownloadExcel={handleDownloadExcel}
              onDownloadPDF={handleDownloadPDF}
              size="md"
            />
          </div>
        </div>

        {activeChips.length > 0 && (
          <ActiveFilterChips chips={activeChips} onClearAll={resetFilters} />
        )}

        {/* Table Content */}
        {isLoading ? (
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-2xs py-16 flex items-center justify-center">
            <Loader />
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-2xs p-8">
            <EmptyState
              icon={MdCheckCircle}
              title={
                hasActiveFilters
                  ? "No Placed Students Match Your Filters"
                  : "No Placed Students Yet"
              }
              subtitle={
                hasActiveFilters
                  ? "Try clearing or changing your search, department, or company filters."
                  : "Students confirmed as placed will appear here with direct access to their full profile."
              }
              actionText={hasActiveFilters ? "Clear All Filters" : undefined}
              onAction={hasActiveFilters ? resetFilters : undefined}
            />
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 pl-4 pr-2 w-10">
                      <input
                        type="checkbox"
                        checked={isAllSelected}
                        onChange={toggleSelectAll}
                        className="w-4 h-4 rounded border-slate-300 text-orange-500 focus:ring-orange-500 cursor-pointer"
                      />
                    </th>
                    <th className="py-3.5 px-3 text-center w-14">S.No</th>
                    <th className="py-3.5 px-4">Student</th>
                    <th className="py-3.5 px-4">Department</th>
                    <th className="py-3.5 px-4">Company & Role</th>
                    <th className="py-3.5 px-4">Package</th>
                    <th className="py-3.5 px-4">Location / Joining</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs font-semibold text-slate-700">
                  {paginatedStudents.map((s, idx) => {
                    const p = s.placedInfo || {};
                    const serial = (currentPage - 1) * pageSize + idx + 1;
                    const deptName =
                      s.subDepartmentId?.departmentId?.name || s.subDepartmentId?.name || "—";
                    const uiux = isUiuxStudent(s);

                    return (
                      <tr
                        key={s._id}
                        onClick={() => navigate(`/student-profile/${s._id}`)}
                        className="hover:bg-orange-50/30 transition cursor-pointer"
                      >
                        <td
                          className="py-3.5 pl-4 pr-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            checked={selectedStudentIds.includes(s._id)}
                            onChange={() => toggleSelectStudent(s._id)}
                            className="w-4 h-4 rounded border-slate-300 text-orange-500 focus:ring-orange-500 cursor-pointer"
                          />
                        </td>

                        <td className="py-3.5 px-3 text-center font-bold text-slate-400">
                          {serial}
                        </td>

                        {/* Student */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3 min-w-[200px]">
                            <Avatar
                              firstName={s.firstName}
                              lastName={s.lastName}
                              imageUrl={s.image}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <p className="font-extrabold text-slate-900 text-sm hover:text-orange-600 transition truncate">
                                {s.firstName} {s.lastName}
                              </p>
                              <p className="text-[11px] text-slate-500 font-medium truncate">
                                {s.course || "—"}
                                {s.currentLevelName ? ` • ${s.currentLevelName}` : ""}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Department */}
                        <td className="py-3.5 px-4">
                          <div className="flex flex-col items-start gap-1">
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold">
                              {deptName}
                            </span>
                            {uiux && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200 text-[10px] font-bold">
                                <MdDesignServices size={11} /> UI/UX
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Company & Role */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2.5 min-w-[180px]">
                            <CompanyLogo
                              companyName={p.companyName}
                              logoUrl={getCompanyLogo(s)}
                              size="w-9 h-9"
                            />
                            <div className="min-w-0">
                              <p className="font-extrabold text-slate-900 truncate">
                                {p.companyName || "—"}
                              </p>
                              <p className="text-[11px] text-slate-500 font-medium truncate">
                                {p.jobProfile || "Placed Candidate"}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Package */}
                        <td className="py-3.5 px-4">
                          <div className="flex flex-col items-start gap-1">
                            {getSalaryInLPA(p.salary) > 0 ? (
                              <span className="font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-lg text-xs">
                                {formatSalaryLPA(p.salary)}
                              </span>
                            ) : (
                              <span className="text-slate-400 font-medium">—</span>
                            )}
                            <span className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 text-[10px] font-bold">
                              {p.jobType || "Full-Time"}
                            </span>
                          </div>
                        </td>

                        {/* Location / Joining */}
                        <td className="py-3.5 px-4">
                          <div className="space-y-0.5 text-[11px]">
                            <p className="font-bold text-slate-700 flex items-center gap-1">
                              <MdLocationOn size={13} className="text-slate-400 shrink-0" />
                              <span className="truncate max-w-[140px]">{p.location || "—"}</span>
                            </p>
                            <p className="text-slate-500 flex items-center gap-1">
                              <MdCalendarToday size={12} className="text-slate-400 shrink-0" />
                              <span>
                                {p.joiningDate
                                  ? new Date(p.joiningDate).toLocaleDateString("en-IN", {
                                      day: "2-digit",
                                      month: "short",
                                      year: "numeric",
                                    })
                                  : "—"}
                              </span>
                            </p>
                          </div>
                        </td>

                        {/* Actions */}
                        <td
                          className="py-3.5 px-4 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => navigate(`/student-profile/${s._id}`)}
                            className="px-3 py-1.5 rounded-xl bg-orange-50 hover:bg-orange-500 text-orange-600 hover:text-white border border-orange-200 hover:border-orange-500 font-bold text-[11px] transition inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            title="Open Full Student Profile"
                          >
                            <MdOpenInNew size={13} /> Profile
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Pagination */}
        {!isLoading && filteredStudents.length > pageSize && (
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-2xs">
            <Pagination
              totalItems={filteredStudents.length}
              currentPage={currentPage}
              pageSize={pageSize}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
              label="students"
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default PlacedStudentsList;
