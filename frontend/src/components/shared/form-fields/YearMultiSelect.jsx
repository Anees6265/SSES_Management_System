import { useState, useRef, useEffect } from "react";
import { ChevronDown, Check } from "lucide-react";

const DEFAULT_YEARS = ["1st Year", "2nd Year", "3rd Year", "4th Year"];

const YearMultiSelect = ({
  options = DEFAULT_YEARS,
  selectedYears = [],
  onChange,
  placeholder = "All Years",
  className = "",
  buttonClassName = "",
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const normalizedSelected = Array.isArray(selectedYears) ? selectedYears : [];
  const isAll = normalizedSelected.length === 0;

  const toggleYear = (year) => {
    const exists = normalizedSelected.includes(year);
    const next = exists
      ? normalizedSelected.filter((y) => y !== year)
      : options.filter((y) => y === year || normalizedSelected.includes(y));
    onChange?.(next.length === options.length ? [] : next);
  };

  const handleSelectAll = () => {
    onChange?.([]);
  };

  const displayLabel = (() => {
    if (isAll) return placeholder;
    if (normalizedSelected.length === 1) return normalizedSelected[0];
    if (normalizedSelected.length === 2) return normalizedSelected.join(", ");
    return `${normalizedSelected.length} Years`;
  })();

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className={
          buttonClassName ||
          "h-10 w-full flex items-center justify-between gap-2 px-3 border border-gray-200 bg-white rounded-xl text-xs sm:text-sm text-gray-700 font-medium transition-colors cursor-pointer hover:border-gray-400 focus:outline-none shadow-2xs"
        }
      >
        <span className="truncate flex items-center gap-1.5">
          <span>{displayLabel}</span>
          {!isAll && (
            <span className="inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-orange-100 text-orange-700">
              {normalizedSelected.length}
            </span>
          )}
        </span>
        <ChevronDown
          size={15}
          className={`text-gray-400 shrink-0 transition-transform duration-150 ${isOpen ? "rotate-180" : ""}`}
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-multiselectable="true"
          className="absolute right-0 mt-1.5 w-52 bg-white border border-gray-200 rounded-xl shadow-lg p-1.5 z-50"
        >
          {/* All Years option */}
          <label
            onClick={handleSelectAll}
            className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg cursor-pointer text-xs sm:text-sm transition-colors ${
              isAll ? "bg-orange-50 text-orange-700 font-semibold" : "text-gray-700 hover:bg-gray-50 font-medium"
            }`}
          >
            <span
              className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                isAll
                  ? "bg-orange-500 border-orange-500 text-white"
                  : "bg-white border-gray-300"
              }`}
            >
              {isAll && <Check size={11} strokeWidth={3} />}
            </span>
            <span>{placeholder}</span>
          </label>

          <div className="my-1 border-t border-gray-100" />

          {/* Individual Year Checkboxes */}
          <div className="space-y-0.5">
            {options.map((year) => {
              const checked = normalizedSelected.includes(year);
              return (
                <label
                  key={year}
                  className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg cursor-pointer text-xs sm:text-sm transition-colors ${
                    checked ? "bg-orange-50 text-orange-700 font-semibold" : "text-gray-700 hover:bg-gray-50 font-medium"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleYear(year)}
                    className="sr-only"
                  />
                  <span
                    className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                      checked
                        ? "bg-orange-500 border-orange-500 text-white"
                        : "bg-white border-gray-300"
                    }`}
                  >
                    {checked && <Check size={11} strokeWidth={3} />}
                  </span>
                  <span>{year}</span>
                </label>
              );
            })}
          </div>

          {!isAll && (
            <div className="mt-1 pt-1 border-t border-gray-100 flex justify-end px-1">
              <button
                type="button"
                onClick={handleSelectAll}
                className="text-[11px] font-bold text-orange-600 hover:text-orange-700 px-2 py-1 rounded-md hover:bg-orange-50 cursor-pointer transition-colors"
              >
                Clear
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default YearMultiSelect;
