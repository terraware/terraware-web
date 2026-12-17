import { Dispatch, SetStateAction, useCallback, useEffect, useState } from 'react';

import {
  EditableTableColumnFiltersState,
  EditableTableColumnOrderState,
  EditableTableColumnPinning,
  EditableTableColumnVisibilityState,
  EditableTableDensity,
  EditableTablePaginationState,
  EditableTableSortingState,
} from '@terraware/web-components';

import { TableSettings } from 'src/components/common/CurrentView/tableSettings';
import { TableDefinition } from 'src/types/Tables';
import normalizePersistedColumnFilters from 'src/utils/tableColumnFilters';

type UseTableStateOptions = {
  defaultColumnOrder?: EditableTableColumnOrderState;
  defaultColumnPinning?: EditableTableColumnPinning;
  defaultColumnVisibility?: EditableTableColumnVisibilityState;
  defaultSorting?: EditableTableSortingState;
  persistedMultiSelectColumnIds?: string[];
  persistColumnPinning?: boolean;
  persistFilters?: boolean;
  normalizeColumnFilters?: (filters: EditableTableColumnFiltersState) => EditableTableColumnFiltersState;
  persistGlobalFilter?: boolean;
  persistSorting?: boolean;
  persistPageIndex?: {
    isLoading?: boolean;
    scope?: string;
  };
};

const EMPTY_COLUMN_FILTERS: EditableTableColumnFiltersState = [];

const mergeColumnOrder = (
  saved: EditableTableColumnOrderState,
  defaultColumnOrder: EditableTableColumnOrderState
): EditableTableColumnOrderState => {
  const merged = [...saved];

  defaultColumnOrder.forEach((id, index) => {
    if (merged.includes(id)) {
      return;
    }
    const precedingId = defaultColumnOrder
      .slice(0, index)
      .reverse()
      .find((candidate) => merged.includes(candidate));
    merged.splice(precedingId === undefined ? 0 : merged.indexOf(precedingId) + 1, 0, id);
  });

  return merged;
};

const useTableState = ({ storageKey }: TableDefinition, options?: UseTableStateOptions) => {
  const {
    defaultColumnOrder = [],
    defaultColumnPinning = {},
    defaultColumnVisibility = {},
    defaultSorting = [],
    persistedMultiSelectColumnIds = [],
    persistColumnPinning = false,
    persistFilters = false,
    normalizeColumnFilters,
    persistGlobalFilter = false,
    persistSorting = false,
    persistPageIndex,
  } = options ?? {};

  const pageIndexStorageKey = persistPageIndex
    ? `${storageKey}-pageIndex${persistPageIndex.scope ? `-${persistPageIndex.scope}` : ''}`
    : undefined;

  const readPageIndex = () => {
    try {
      const savedIndex = pageIndexStorageKey ? Number(sessionStorage.getItem(pageIndexStorageKey)) : 0;
      return Number.isSafeInteger(savedIndex) && savedIndex > 0 ? savedIndex : 0;
    } catch {
      return 0;
    }
  };

  const persistedMultiSelectIds = new Set(persistedMultiSelectColumnIds);

  const [columnOrder, setColumnOrder] = useState<EditableTableColumnOrderState>(() => {
    try {
      const saved = localStorage.getItem(`${storageKey}-columnOrder`);
      return saved
        ? mergeColumnOrder(JSON.parse(saved) as EditableTableColumnOrderState, defaultColumnOrder)
        : defaultColumnOrder;
    } catch {
      return defaultColumnOrder;
    }
  });

  const [columnVisibility, setColumnVisibility] = useState<EditableTableColumnVisibilityState>(() => {
    try {
      const saved = localStorage.getItem(`${storageKey}-columnVisibility`);
      if (!saved) {
        return defaultColumnVisibility;
      }
      return { ...defaultColumnVisibility, ...(JSON.parse(saved) as EditableTableColumnVisibilityState) };
    } catch {
      return defaultColumnVisibility;
    }
  });

  const [columnPinning, setColumnPinning] = useState<EditableTableColumnPinning>(() => {
    if (!persistColumnPinning) {
      return defaultColumnPinning;
    }
    try {
      const saved = localStorage.getItem(`${storageKey}-columnPinning`);
      return saved ? (JSON.parse(saved) as EditableTableColumnPinning) : defaultColumnPinning;
    } catch {
      return defaultColumnPinning;
    }
  });

  const [globalFilterState, setGlobalFilter] = useState<string | undefined>(() => {
    if (!persistGlobalFilter) {
      return undefined;
    }
    try {
      return localStorage.getItem(`${storageKey}-globalFilter`) ?? undefined;
    } catch {
      return undefined;
    }
  });
  const globalFilter = globalFilterState ?? '';

  const [density, setDensity] = useState<EditableTableDensity>(() => {
    try {
      return (localStorage.getItem(`${storageKey}-density`) as EditableTableDensity) || 'comfortable';
    } catch {
      return 'comfortable';
    }
  });

  const [columnFiltersState, setColumnFiltersState] = useState<EditableTableColumnFiltersState | undefined>(() => {
    if (!persistFilters) {
      return undefined;
    }
    try {
      const saved = localStorage.getItem(`${storageKey}_columnFilters`);
      if (!saved) {
        return undefined;
      }
      const filters = normalizePersistedColumnFilters(
        JSON.parse(saved) as EditableTableColumnFiltersState,
        persistedMultiSelectIds
      );
      return normalizeColumnFilters ? normalizeColumnFilters(filters) : filters;
    } catch {
      return undefined;
    }
  });
  const columnFilters = columnFiltersState ?? EMPTY_COLUMN_FILTERS;

  const setColumnFilters = useCallback<Dispatch<SetStateAction<EditableTableColumnFiltersState>>>(
    (updater) => {
      setColumnFiltersState((previous) => {
        const next = typeof updater === 'function' ? updater(previous ?? EMPTY_COLUMN_FILTERS) : updater;
        return normalizeColumnFilters ? normalizeColumnFilters(next) : next;
      });
    },
    [normalizeColumnFilters]
  );

  const [showColumnFilters, setShowColumnFilters] = useState<boolean>(() => {
    if (!persistFilters) {
      return false;
    }
    try {
      const saved = localStorage.getItem(`${storageKey}_columnFilters`);
      if (saved) {
        const parsed = JSON.parse(saved) as EditableTableColumnFiltersState;
        return Array.isArray(parsed) && parsed.length > 0;
      }
    } catch {
      // ignore
    }
    return false;
  });

  const [showGlobalFilter, setShowGlobalFilter] = useState(() => !!globalFilter);

  const [pagination, setPagination] = useState<EditableTablePaginationState>(() => {
    try {
      const savedPageSize = localStorage.getItem(`${storageKey}-pageSize`);
      const parsedSize = savedPageSize ? Number(savedPageSize) : null;
      return {
        pageIndex: readPageIndex(),
        pageSize: parsedSize && !isNaN(parsedSize) && parsedSize > 0 ? parsedSize : 10,
      };
    } catch {
      return { pageIndex: readPageIndex(), pageSize: 10 };
    }
  });

  const [paginationStorageKey, setPaginationStorageKey] = useState(pageIndexStorageKey);
  const [isRestoringPageIndex, setIsRestoringPageIndex] = useState(!!pageIndexStorageKey);
  if (paginationStorageKey !== pageIndexStorageKey) {
    setPaginationStorageKey(pageIndexStorageKey);
    setIsRestoringPageIndex(!!pageIndexStorageKey);
    setPagination((prev) => ({ ...prev, pageIndex: readPageIndex() }));
  }

  const isLoadingPage = persistPageIndex?.isLoading ?? false;
  useEffect(() => {
    if (!pageIndexStorageKey || isLoadingPage) {
      return;
    }
    // TanStack queues page resets when it computes a row model. Keep restoration active until
    // any reset queued by the newly loaded rows has run.
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) {
        setIsRestoringPageIndex(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [pageIndexStorageKey, isLoadingPage]);

  useEffect(() => {
    if (!pageIndexStorageKey || isLoadingPage) {
      return;
    }
    try {
      sessionStorage.setItem(pageIndexStorageKey, String(pagination.pageIndex));
    } catch {
      // ignore
    }
  }, [pageIndexStorageKey, pagination.pageIndex, isLoadingPage]);

  const onPaginationChange = (
    updater: EditableTablePaginationState | ((prev: EditableTablePaginationState) => EditableTablePaginationState)
  ) => {
    setPagination((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      try {
        localStorage.setItem(`${storageKey}-pageSize`, String(next.pageSize));
      } catch {
        // ignore
      }
      return isLoadingPage ? { ...next, pageIndex: prev.pageIndex } : next;
    });
  };

  const [sorting, setSorting] = useState<EditableTableSortingState>(() => {
    if (persistSorting) {
      try {
        const saved = localStorage.getItem(`${storageKey}-sorting`);
        return saved ? (JSON.parse(saved) as EditableTableSortingState) : defaultSorting;
      } catch {
        return defaultSorting;
      }
    }
    return defaultSorting;
  });

  useEffect(() => {
    try {
      localStorage.setItem(`${storageKey}-columnOrder`, JSON.stringify(columnOrder));
    } catch {
      // ignore
    }
  }, [columnOrder, storageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(`${storageKey}-columnVisibility`, JSON.stringify(columnVisibility));
    } catch {
      // ignore
    }
  }, [columnVisibility, storageKey]);

  useEffect(() => {
    if (!persistFilters || columnFiltersState === undefined) {
      return;
    }
    try {
      localStorage.setItem(`${storageKey}_columnFilters`, JSON.stringify(columnFiltersState));
    } catch {
      // ignore
    }
  }, [columnFiltersState, persistFilters, storageKey]);

  useEffect(() => {
    if (!persistColumnPinning) {
      return;
    }
    try {
      localStorage.setItem(`${storageKey}-columnPinning`, JSON.stringify(columnPinning));
    } catch {
      // ignore
    }
  }, [columnPinning, persistColumnPinning, storageKey]);

  useEffect(() => {
    if (!persistGlobalFilter || globalFilterState === undefined) {
      return;
    }
    try {
      localStorage.setItem(`${storageKey}-globalFilter`, globalFilterState);
    } catch {
      // ignore
    }
  }, [globalFilterState, persistGlobalFilter, storageKey]);

  useEffect(() => {
    if (!persistSorting) {
      return;
    }
    try {
      localStorage.setItem(`${storageKey}-sorting`, JSON.stringify(sorting));
    } catch {
      // ignore
    }
  }, [persistSorting, sorting, storageKey]);

  const [defaultViewSettings] = useState<Partial<TableSettings>>(() => ({
    ...(options?.defaultColumnOrder && { columnOrder: options.defaultColumnOrder }),
    ...(options?.defaultColumnPinning && { columnPinning: options.defaultColumnPinning }),
    ...(options?.defaultColumnVisibility && { columnVisibility: options.defaultColumnVisibility }),
    ...(options?.defaultSorting && { sorting: options.defaultSorting }),
  }));

  const onDensityChange = (updater: EditableTableDensity | ((prev: EditableTableDensity) => EditableTableDensity)) => {
    setDensity((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      try {
        localStorage.setItem(`${storageKey}-density`, next);
      } catch {
        // ignore
      }
      return next;
    });
  };

  return {
    autoResetPageIndex: pageIndexStorageKey ? !isRestoringPageIndex : undefined,
    columnFilters,
    columnOrder,
    columnPinning,
    columnVisibility,
    defaultViewSettings,
    density,
    globalFilter,
    hasColumnFilterState: columnFiltersState !== undefined,
    hasGlobalFilterState: globalFilterState !== undefined,
    isLoadingPage,
    onDensityChange,
    onPaginationChange,
    pagination,
    setColumnFilters,
    setColumnOrder,
    setColumnPinning,
    setColumnVisibility,
    setGlobalFilter,
    setShowColumnFilters,
    setShowGlobalFilter,
    setSorting,
    showColumnFilters,
    showGlobalFilter,
    sorting,
  };
};

export default useTableState;
