/* eslint-disable react/prop-types */
import { useState, useMemo } from "react";
import { toast } from "react-toastify";
import {
  useGetNewPlacedStudentsQuery,
  useGetAllCompaniesQuery,
  useGetAllDepartmentsQuery,
} from "../../../redux/api/authApi";
import { pdf } from "@react-pdf/renderer";
import CreatePostModal from "./CreatePostModal";
import Pagination from "../../shared/pagination/Pagination";
import Loader from "../../shared/loader/Loader";
import Header from "../../shared/sidebar/Header";
import EmptyState from "../../shared/empty-state/EmptyState";
import SelectDropdown from "../../shared/form-fields/SelectDropdown";
import ActiveFilterChips from "../../shared/search-export/ActiveFilterChips";
import { usePersistentFilters } from "../../../hooks/usePersistentFilters";
import PlacementPostPDF from "./PlacementPostPDF";
import PlacementPosterCard from "./PlacementPosterCard";
import { toTitleCase, smartCapitalize } from "./placementPosterUtils";
import { getSalaryInLPA, formatSalaryLPA } from "../../../utils/salaryHelpers";
import Avatar from "../../shared/Avatar";
import { 
  MdSchool, MdBusiness, MdFileDownload, 
  MdSearch, MdGridView, MdViewList, MdEdit,
  MdClose, MdWork, MdRefresh, MdVisibility
} from "react-icons/md";

/* ─── Company Logo Tile ───────────────────────────────────── */
const CompanyLogo = ({ companyName, logoUrl, size = "w-10 h-10" }) => {
  const [imgError, setImgError] = useState(false);
  const name = companyName || "Company";
  const initial = name.trim() ? name.trim().charAt(0).toUpperCase() : "C";

  if (logoUrl && !imgError) {
    return (
      <div
        className={`${size} rounded-xl bg-white border border-slate-200/90 shadow-2xs p-1 flex items-center justify-center shrink-0 overflow-hidden transition-all duration-200`}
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
      className={`${size} rounded-xl bg-gradient-to-br from-orange-50 via-amber-50 to-orange-100 text-orange-600 border border-orange-200/80 flex items-center justify-center font-black text-xs shadow-2xs shrink-0 select-none`}
      title={name}
    >
      {initial}
    </div>
  );
};

/* ─── Main Placed Students Component ──────────────────────── */
const PlacementPost = () => {
  const [isCreatePostModalOpen, setCreatePostModalOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [previewStudent, setPreviewStudent] = useState(null);
  const [viewMode, setViewMode] = useState("grid"); // 'grid' | 'table'
  const defaultPlacementPostFilters = useMemo(() => ({
    searchTerm: "",
    departmentFilter: "All",
    companyFilter: "All",
    courseFilter: "All",
  }), []);

  const {
    filters: postFilters,
    updateFilter: updatePostFilter,
    resetAllFilters: resetAllPostFilters,
  } = usePersistentFilters("placement_post_filters", defaultPlacementPostFilters);

  const searchTerm = postFilters.searchTerm || "";
  const departmentFilter = postFilters.departmentFilter || "All";
  const companyFilter = postFilters.companyFilter || "All";
  const courseFilter = postFilters.courseFilter || "All";

  const setSearchTerm = (s) => updatePostFilter("searchTerm", s);
  const setDepartmentFilter = (d) => updatePostFilter("departmentFilter", d);
  const setCompanyFilter = (c) => updatePostFilter("companyFilter", c);
  const setCourseFilter = (cr) => updatePostFilter("courseFilter", cr);
  const [downloadingId, setDownloadingId] = useState(null);

  // Pagination states (Fixed 10 per page for cards and table)
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  const { data: placedRes, isLoading, error, refetch } = useGetNewPlacedStudentsQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  const { data: companiesData } = useGetAllCompaniesQuery();
  const { data: departmentsData } = useGetAllDepartmentsQuery();

  const departments = useMemo(() => {
    return departmentsData?.data || departmentsData?.departments || (Array.isArray(departmentsData) ? departmentsData : []);
  }, [departmentsData]);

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

  const departmentOptions = useMemo(() => {
    const list = [{ value: "All", label: "All Departments" }];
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

  const allPlacedStudents = useMemo(() => {
    return placedRes?.data || [];
  }, [placedRes]);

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

  // Dynamic filter options
  const companyOptions = useMemo(() => {
    const set = new Set();
    allPlacedStudents.forEach((s) => {
      if (s.placedInfo?.companyName) set.add(s.placedInfo.companyName.trim());
    });
    return [
      { value: "All", label: "All Companies" },
      ...Array.from(set)
        .sort()
        .map((name) => ({ value: name, label: name })),
    ];
  }, [allPlacedStudents]);

  const courseOptions = useMemo(() => {
    const set = new Set();
    allPlacedStudents.forEach((s) => {
      if (s.course) set.add(s.course.trim());
    });
    return [
      { value: "All", label: "All Courses" },
      ...Array.from(set)
        .sort()
        .map((c) => ({ value: c, label: c })),
    ];
  }, [allPlacedStudents]);

  // Filtering logic
  const filteredStudents = useMemo(() => {
    const selectedDeptObj = departments.find((d) => String(d._id || d.id) === String(departmentFilter));
    const selectedDeptName = (selectedDeptObj?.name || selectedDeptObj?.departmentName || "").toLowerCase().trim();
    const selectedDeptIsUiux =
      departmentFilter === "uiux" ||
      selectedDeptName.includes("ui/ux") ||
      selectedDeptName.includes("uiux");

    return allPlacedStudents.filter((s) => {
      // Department filter (including UI/UX)
      if (departmentFilter !== "All") {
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
        ).toLowerCase().trim();

        const matchesDept =
          (selectedDeptIsUiux && isUiuxStudent(s)) ||
          studentDeptId === String(departmentFilter) ||
          (selectedDeptName && studentDeptName === selectedDeptName);

        if (!matchesDept) return false;
      }

      // Search filter
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const fullName = `${s.firstName || ""} ${s.lastName || ""}`.toLowerCase();
        const company = (s.placedInfo?.companyName || "").toLowerCase();
        const role = (s.placedInfo?.jobProfile || "").toLowerCase();
        const course = (s.course || "").toLowerCase();
        const prkey = (s.prkey || "").toLowerCase();

        if (
          !fullName.includes(q) &&
          !company.includes(q) &&
          !role.includes(q) &&
          !course.includes(q) &&
          !prkey.includes(q)
        ) {
          return false;
        }
      }

      // Company filter
      if (
        companyFilter !== "All" &&
        s.placedInfo?.companyName?.toLowerCase() !== companyFilter.toLowerCase()
      ) {
        return false;
      }

      // Course filter
      if (
        courseFilter !== "All" &&
        s.course?.toLowerCase() !== courseFilter.toLowerCase()
      ) {
        return false;
      }

      return true;
    });
  }, [allPlacedStudents, searchTerm, departmentFilter, companyFilter, courseFilter, departments]);

  // Pagination calculation
  const totalPages = Math.ceil(filteredStudents.length / pageSize) || 1;
  const startIndex = (currentPage - 1) * pageSize;
  const paginatedStudents = useMemo(() => {
    return filteredStudents.slice(startIndex, startIndex + pageSize);
  }, [filteredStudents, startIndex, pageSize]);

  const hasActiveFilters =
    Boolean(searchTerm.trim()) ||
    departmentFilter !== "All" ||
    companyFilter !== "All" ||
    courseFilter !== "All";

  const clearAllFilters = () => {
    resetAllPostFilters();
    setCurrentPage(1);
  };

  const activePostChips = useMemo(() => {
    const chips = [];
    if (departmentFilter !== "All") {
      const deptObj = departments.find((d) => String(d._id || d.id) === String(departmentFilter));
      chips.push({
        key: "department",
        label: "Department",
        value: departmentFilter,
        displayValue:
          departmentFilter === "uiux"
            ? "UI/UX"
            : deptObj?.name || deptObj?.departmentName || departmentFilter,
        onRemove: () => {
          setDepartmentFilter("All");
          setCurrentPage(1);
        },
      });
    }
    if (companyFilter !== "All") {
      chips.push({
        key: "company",
        label: "Company",
        value: companyFilter,
        displayValue: companyFilter,
        onRemove: () => {
          setCompanyFilter("All");
          setCurrentPage(1);
        },
      });
    }
    if (courseFilter !== "All") {
      chips.push({
        key: "course",
        label: "Course",
        value: courseFilter,
        displayValue: courseFilter,
        onRemove: () => {
          setCourseFilter("All");
          setCurrentPage(1);
        },
      });
    }
    if (searchTerm.trim()) {
      chips.push({
        key: "search",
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
  }, [departmentFilter, companyFilter, courseFilter, searchTerm, departments]);

  // PDF Download Handler with Toast Feedback & CORS fallback for remote logos/photos
  const downloadPost = async (student) => {
    const sId = student._id || `${student.firstName}_${student.lastName}`;
    try {
      setDownloadingId(sId);
      toast.info(`Generating poster for ${student.firstName}...`, { autoClose: 1500 });
      let blob;
      try {
        blob = await pdf(
          <PlacementPostPDF student={student} companyMap={companyMap} />
        ).toBlob();
      } catch {
        try {
          blob = await pdf(
            <PlacementPostPDF student={student} companyMap={companyMap} disableCompanyLogo />
          ).toBlob();
        } catch {
          blob = await pdf(
            <PlacementPostPDF
              student={student}
              companyMap={companyMap}
              disableCompanyLogo
              disableRemoteStudentImage
            />
          ).toBlob();
        }
      }
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `${student.firstName}_${student.lastName}_placement_post.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(link.href);
      toast.success("Placement poster downloaded successfully!");
    } catch (err) {
      console.error("Error downloading post:", err);
      toast.error("Failed to download poster. Please try again.");
    } finally {
      setDownloadingId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader />
      </div>
    );
  }

  if (error) {
    return (
      <>
        <Header title="Placement Post" />
        <div className="bg-slate-50 min-h-screen p-4 sm:p-6 flex items-center justify-center">
          <div className="max-w-md w-full bg-white p-6 sm:p-8 rounded-3xl border border-red-200 text-center shadow-sm">
            <div className="w-12 h-12 bg-red-50 text-red-600 rounded-2xl flex items-center justify-center mx-auto mb-3">
              <MdClose size={24} />
            </div>
            <h3 className="text-base font-extrabold text-slate-900">Failed to Load Placed Students</h3>
            <p className="text-xs text-slate-500 mt-1">
              Could not retrieve placed students records from server.
            </p>
            <button
              onClick={() => refetch()}
              className="mt-4 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer inline-flex items-center gap-1.5"
            >
              <MdRefresh size={16} /> Retry Fetch
            </button>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <Header
        title="Placement Post"
        badge={`${allPlacedStudents.length} Placed`}
        breadcrumbs={[
          { label: "Placements", path: "/placements/dashboard" },
          { label: "Placement Post" },
        ]}
        actions={
          <div className="flex items-center gap-2">
            {/* Grid vs Table View Toggle */}
            <div className="bg-slate-100 p-1 rounded-xl flex items-center border border-slate-200/80 shadow-2xs">
              <button
                type="button"
                onClick={() => {
                  setViewMode("grid");
                  setCurrentPage(1);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  viewMode === "grid"
                    ? "bg-white text-orange-600 shadow-2xs border border-slate-200"
                    : "text-slate-500 hover:text-slate-900"
                }`}
                title="Posters View"
              >
                <MdGridView className="text-sm" /> Posters
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode("table");
                  setCurrentPage(1);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  viewMode === "table"
                    ? "bg-white text-orange-600 shadow-2xs border border-slate-200"
                    : "text-slate-500 hover:text-slate-900"
                }`}
                title="Table View"
              >
                <MdViewList className="text-sm" /> Table
              </button>
            </div>
          </div>
        }
      />

      <div className="bg-slate-50 min-h-screen pb-16">
        <div className="p-3.5 sm:p-5 lg:p-6 space-y-4 sm:space-y-6 max-w-[1600px] mx-auto">
          {/* Top Control Bar: Search Input & Filter Dropdowns in single row */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white border border-slate-200/80 p-3 sm:p-4 rounded-xl sm:rounded-2xl shadow-2xs">
            {/* Search Input on Left - Standard width */}
            <div className="relative flex-1 max-w-full md:max-w-md">
              <MdSearch size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                placeholder="Search students..."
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

            {/* Filter Dropdowns on Right */}
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Department Filter */}
              <div className="w-full sm:w-44">
                <SelectDropdown
                  value={departmentFilter}
                  onChange={(val) => {
                    setDepartmentFilter(val);
                    setCurrentPage(1);
                  }}
                  options={departmentOptions}
                  placeholder="All Departments"
                  className="w-full"
                  buttonClassName="h-10 w-full flex items-center justify-between gap-1.5 px-3 border border-slate-200 bg-white rounded-xl text-xs text-slate-700 font-semibold shadow-2xs hover:border-orange-500 cursor-pointer"
                  menuClassName="w-full min-w-[180px] z-50 shadow-xl border border-slate-100 rounded-xl max-h-60"
                />
              </div>

              {/* Company Filter */}
              <div className="w-full sm:w-44">
                <SelectDropdown
                  value={companyFilter}
                  onChange={(val) => {
                    setCompanyFilter(val);
                    setCurrentPage(1);
                  }}
                  options={companyOptions}
                  placeholder="All Companies"
                  className="w-full"
                  buttonClassName="h-10 w-full flex items-center justify-between gap-1.5 px-3 border border-slate-200 bg-white rounded-xl text-xs text-slate-700 font-semibold shadow-2xs hover:border-orange-500 cursor-pointer"
                  menuClassName="w-full min-w-[180px] z-50 shadow-xl border border-slate-100 rounded-xl max-h-60"
                />
              </div>

              {/* Course Filter */}
              <div className="w-full sm:w-44">
                <SelectDropdown
                  value={courseFilter}
                  onChange={(val) => {
                    setCourseFilter(val);
                    setCurrentPage(1);
                  }}
                  options={courseOptions}
                  placeholder="All Courses"
                  className="w-full"
                  buttonClassName="h-10 w-full flex items-center justify-between gap-1.5 px-3 border border-slate-200 bg-white rounded-xl text-xs text-slate-700 font-semibold shadow-2xs hover:border-orange-500 cursor-pointer"
                  menuClassName="w-full min-w-[180px] z-50 shadow-xl border border-slate-100 rounded-xl max-h-60"
                />
              </div>

              {/* Reset Filters */}
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="h-10 px-3 bg-orange-50 hover:bg-orange-100 text-orange-600 border border-orange-200 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer shrink-0"
                  title="Clear Filters"
                >
                  <MdClose size={15} /> Clear Filters
                </button>
              )}
            </div>
          </div>

          {activePostChips.length > 0 && (
            <ActiveFilterChips
              chips={activePostChips}
              onClearAll={clearAllFilters}
            />
          )}

          {/* ── Content View: Empty State OR Grid OR Table ── */}
          {filteredStudents.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-2xs p-8">
              <EmptyState
                icon={MdSchool}
                title={hasActiveFilters ? "No Placed Students Match Your Filters" : "No Placed Students Recorded Yet"}
                subtitle={
                  hasActiveFilters
                    ? "Try adjusting your search criteria, department, company, or course filters."
                    : "Confirmed student placement offers and success stories will appear here."
                }
                actionText={hasActiveFilters ? "Clear All Filters" : undefined}
                onAction={hasActiveFilters ? clearAllFilters : undefined}
              />
            </div>
          ) : viewMode === "grid" ? (
            /* ── Poster Cards Grid ── */
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {paginatedStudents.map((student, idx) => {
                  const isDownloading =
                    downloadingId === (student._id || `${student.firstName}_${student.lastName}`);

                  return (
                    <div
                      key={student._id || idx}
                      className="bg-white rounded-3xl shadow-2xs hover:shadow-xl transition-all duration-300 border border-slate-200/90 flex flex-col justify-between overflow-hidden relative group"
                    >
                      {/* Redesigned Visual Placement Poster Canvas */}
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => setPreviewStudent(student)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setPreviewStudent(student);
                          }
                        }}
                        className="cursor-pointer relative focus:outline-none"
                        title="Click to preview full poster"
                      >
                        <PlacementPosterCard
                          student={student}
                          companyMap={companyMap}
                          size="card"
                        />
                        <div className="absolute top-3 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none z-30">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-900/75 text-white text-[10px] font-bold backdrop-blur-xs shadow-sm">
                            <MdVisibility size={12} />
                            Preview
                          </span>
                        </div>
                      </div>

                      {/* Card Footer: Action Buttons */}
                      <div className="px-4 py-3 bg-slate-50/80 border-t border-slate-100 flex items-center gap-2">
                        <button
                          onClick={() => setPreviewStudent(student)}
                          className="bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold py-2 px-3 rounded-xl transition shadow-2xs hover:shadow-xs flex items-center justify-center gap-1 cursor-pointer active:scale-98"
                          title="Preview Poster"
                        >
                          <MdVisibility size={15} className="text-slate-600" />
                          <span className="hidden sm:inline">View</span>
                        </button>
                        <button
                          onClick={() => downloadPost(student)}
                          disabled={isDownloading}
                          className="flex-1 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-xs font-bold py-2 px-3 rounded-xl transition shadow-xs hover:shadow-md flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 active:scale-98"
                          title="Download Offer Poster PDF"
                        >
                          <MdFileDownload size={16} />
                          <span>{isDownloading ? "Generating..." : "Poster PDF"}</span>
                        </button>
                        <button
                          onClick={() => {
                            setSelectedStudent(student);
                            setCreatePostModalOpen(true);
                          }}
                          className="bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold py-2 px-3 rounded-xl transition shadow-2xs hover:shadow-xs flex items-center justify-center gap-1.5 cursor-pointer active:scale-98"
                          title="Edit Placement Details"
                        >
                          <MdEdit size={14} className="text-orange-500" />
                          <span>Edit</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Grid Pagination Footer */}
              {filteredStudents.length > pageSize && (
                <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 px-4 sm:px-6 py-3 sm:py-4 shadow-2xs">
                  <Pagination
                    totalItems={filteredStudents.length}
                    currentPage={currentPage}
                    pageSize={pageSize}
                    totalPages={totalPages}
                    onPageChange={setCurrentPage}
                    label="placement offers"
                  />
                </div>
              )}
            </div>
          ) : (
            /* ── Data Table View ── */
            <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-2xs overflow-hidden">
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      <th className="py-3.5 px-3 text-center w-16">S.No.</th>
                      <th className="py-3.5 px-5">Placed Student</th>
                      <th className="py-3.5 px-5">Hiring Partner</th>
                      <th className="py-3.5 px-5">Job Profile / Role</th>
                      <th className="py-3.5 px-5">Offered Package</th>
                      <th className="py-3.5 px-5">Job Type</th>
                      <th className="py-3.5 px-5 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs font-semibold text-slate-700">
                    {paginatedStudents.map((student, idx) => {
                      const companyName = student.placedInfo?.companyName || "Company";
                      const compObj =
                        student.placedInfo?.companyRef ||
                        companyMap[companyName.toLowerCase().trim()];
                      const logoUrl = compObj?.companyLogo;
                      const isDownloading =
                        downloadingId === (student._id || `${student.firstName}_${student.lastName}`);

                      return (
                        <tr
                          key={student._id || idx}
                          className="hover:bg-slate-50/70 transition group border-b border-slate-100 last:border-b-0"
                        >
                          {/* S.No. */}
                          <td className="py-3.5 px-3 text-center font-semibold text-slate-500">
                            {startIndex + idx + 1}
                          </td>

                          {/* Student Profile */}
                          <td className="py-3.5 px-5">
                            <div className="flex items-center gap-3">
                              <Avatar
                                firstName={student.firstName}
                                lastName={student.lastName}
                                imageUrl={student.image}
                              />
                              <div>
                                <p className="font-extrabold text-slate-900 group-hover:text-orange-600 transition truncate max-w-[190px]">
                                  {toTitleCase(student.firstName)} {toTitleCase(student.lastName)}
                                </p>
                                <span className="text-[11px] text-slate-400 font-medium">
                                  {student.course || "Course"}
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* Company */}
                          <td className="py-3.5 px-5">
                            <div className="flex items-center gap-2.5">
                              <CompanyLogo companyName={companyName} logoUrl={logoUrl} size="w-9 h-9" />
                              <div className="min-w-0">
                                <p className="font-extrabold text-slate-900 truncate max-w-[170px]">
                                  {smartCapitalize(companyName)}
                                </p>
                                <span className="text-[11px] text-slate-400 font-medium truncate block max-w-[170px]">
                                  {student.placedInfo?.location || compObj?.location || "Campus Placement"}
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* Job Profile */}
                          <td className="py-3.5 px-5">
                            <span className="px-2.5 py-1 bg-blue-50 text-blue-700 rounded-lg text-xs font-bold border border-blue-100/80 inline-block">
                              {toTitleCase(student.placedInfo?.jobProfile || "Associate")}
                            </span>
                          </td>

                          {/* Salary */}
                          <td className="py-3.5 px-5">
                            {getSalaryInLPA(student.placedInfo?.salary) > 0 ? (
                              <span className="font-black text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg text-xs border border-emerald-100/80">
                                {formatSalaryLPA(student.placedInfo.salary)}
                              </span>
                            ) : (
                              <span className="text-slate-400 font-medium">—</span>
                            )}
                          </td>

                          {/* Job Type */}
                          <td className="py-3.5 px-5">
                            <span className="px-2.5 py-1 bg-purple-50 text-purple-700 rounded-lg text-[11px] font-bold border border-purple-100">
                              {student.placedInfo?.jobType || "Full-Time"}
                            </span>
                          </td>

                          {/* Actions */}
                          <td className="py-3.5 px-5 text-center">
                            <div className="flex items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => setPreviewStudent(student)}
                                className="border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-xs font-bold px-2.5 py-1.5 rounded-xl transition shadow-2xs flex items-center gap-1 cursor-pointer active:scale-95"
                                title="Preview Placement Poster"
                              >
                                <MdVisibility size={14} className="text-slate-600" />
                                <span>View</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => downloadPost(student)}
                                disabled={isDownloading}
                                className="bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-xs font-bold px-3 py-1.5 rounded-xl transition shadow-xs flex items-center gap-1 cursor-pointer disabled:opacity-50 active:scale-95"
                                title="Download Poster PDF"
                              >
                                <MdFileDownload size={14} />
                                <span>{isDownloading ? "..." : "Poster"}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedStudent(student);
                                  setCreatePostModalOpen(true);
                                }}
                                className="border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-xs font-bold px-3 py-1.5 rounded-xl transition shadow-2xs flex items-center gap-1 cursor-pointer active:scale-95"
                                title="Edit Placement Record"
                              >
                                <MdEdit size={13} className="text-orange-500" />
                                <span>Edit</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Table Cards */}
              <div className="md:hidden divide-y divide-slate-100">
                {paginatedStudents.map((student, idx) => {
                  const companyName = student.placedInfo?.companyName || "Company";
                  const compObj =
                    student.placedInfo?.companyRef ||
                    companyMap[companyName.toLowerCase().trim()];
                  const logoUrl = compObj?.companyLogo;
                  const isDownloading =
                    downloadingId === (student._id || `${student.firstName}_${student.lastName}`);

                  return (
                    <div
                      key={student._id || idx}
                      className="p-4 space-y-3 hover:bg-slate-50/60 transition"
                    >
                      <div className="flex items-center gap-3">
                        <Avatar
                          firstName={student.firstName}
                          lastName={student.lastName}
                          imageUrl={student.image}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="font-extrabold text-slate-900 text-sm truncate">
                            {toTitleCase(student.firstName)} {toTitleCase(student.lastName)}
                          </p>
                          <p className="text-[11px] text-slate-400 font-medium truncate">
                            {student.course || "Course"}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                        <CompanyLogo companyName={companyName} logoUrl={logoUrl} size="w-8 h-8" />
                        <div className="min-w-0 flex-1">
                          <p className="font-extrabold text-xs text-slate-900 truncate">
                            {smartCapitalize(companyName)}
                          </p>
                          <p className="text-[11px] text-slate-400 truncate">
                            {toTitleCase(student.placedInfo?.jobProfile || "Associate")}
                          </p>
                        </div>
                        {getSalaryInLPA(student.placedInfo?.salary) > 0 && (
                          <span className="font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-lg text-xs border border-emerald-100">
                            {formatSalaryLPA(student.placedInfo.salary)}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => downloadPost(student)}
                          disabled={isDownloading}
                          className="flex-1 bg-orange-500 hover:bg-orange-600 active:bg-orange-700 text-white text-xs font-bold py-2 rounded-xl transition shadow-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <MdFileDownload size={15} />
                          <span>{isDownloading ? "..." : "Poster PDF"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedStudent(student);
                            setCreatePostModalOpen(true);
                          }}
                          className="flex-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold py-2 rounded-xl transition shadow-2xs flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <MdEdit size={14} className="text-orange-500" />
                          <span>Edit</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Table Pagination Footer */}
              {filteredStudents.length > pageSize && (
                <div className="border-t border-slate-200/80 px-3 sm:px-6 py-3 sm:py-4 bg-white rounded-b-2xl sm:rounded-b-3xl">
                  <Pagination
                    totalItems={filteredStudents.length}
                    currentPage={currentPage}
                    pageSize={pageSize}
                    totalPages={totalPages}
                    onPageChange={setCurrentPage}
                    label="placement offers"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal: Full Poster Preview */}
        {previewStudent && (
          <div
            className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setPreviewStudent(null)}
          >
            <div
              className="bg-white rounded-3xl max-w-xl w-full p-4 sm:p-5 shadow-2xl border border-slate-200 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                    Placement Poster Preview
                  </h3>
                  <p className="text-xs text-slate-500">
                    {toTitleCase(previewStudent.firstName)} {toTitleCase(previewStudent.lastName)}
                  </p>
                </div>
                <button
                  onClick={() => setPreviewStudent(null)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                  aria-label="Close Preview"
                >
                  <MdClose size={20} />
                </button>
              </div>

              <PlacementPosterCard
                student={previewStudent}
                companyMap={companyMap}
                size="preview"
                className="rounded-2xl border border-slate-200 shadow-sm"
              />

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  onClick={() => {
                    const target = previewStudent;
                    setPreviewStudent(null);
                    setSelectedStudent(target);
                    setCreatePostModalOpen(true);
                  }}
                  className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold py-2.5 px-4 rounded-xl transition flex items-center gap-1.5 cursor-pointer"
                >
                  <MdEdit size={15} className="text-orange-500" />
                  <span>Edit Details</span>
                </button>
                <button
                  onClick={() => downloadPost(previewStudent)}
                  disabled={
                    downloadingId ===
                    (previewStudent._id ||
                      `${previewStudent.firstName}_${previewStudent.lastName}`)
                  }
                  className="bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-xs font-bold py-2.5 px-5 rounded-xl transition shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <MdFileDownload size={16} />
                  <span>Download Poster PDF</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Update Placement Post */}
        <CreatePostModal
          isOpen={isCreatePostModalOpen}
          onClose={() => {
            setCreatePostModalOpen(false);
            setSelectedStudent(null);
          }}
          student={selectedStudent}
          isUpdateMode={true}
          onSuccess={refetch}
        />
      </div>
    </>
  );
};

export default PlacementPost;
