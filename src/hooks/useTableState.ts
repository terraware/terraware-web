import { Dispatch, SetStateAction, useCallback, useEffect, useState } from 'react';

import {
  ColumnFiltersState,
  ColumnOrderState,
  ColumnVisibilityState,
  PaginationState,
  SortingState,
} from '@tanstack/react-table';
import { EditableTableColumnPinning, EditableTableProps } from '@terraware/web-components';

import { TableSettings } from 'src/components/common/CurrentView/tableSettings';
import { TableDefinition } from 'src/types/Tables';
import normalizePersistedColumnFilters from 'src/utils/tableColumnFilters';

type TableDensity = NonNullable<EditableTableProps<object>['density']>;

type UseTableStateOptions = {
  defaultColumnOrder?: ColumnOrderState;
  defaultColumnPinning?: EditableTableColumnPinning;
  defaultColumnVisibility?: ColumnVisibilityState;
  defaultSorting?: SortingState;
  persistedMultiSelectColumnIds?: string[];
  persistColumnPinning?: boolean;
  persistFilters?: boolean;
  normalizeColumnFilters?: (filters: ColumnFiltersState) => ColumnFiltersState;
  persistGlobalFilter?: boolean;
  persistSorting?: boolean;
  persistPageIndex?: {
    isLoading?: boolean;
    scope?: string;
  };
};

const mergeColumnOrder = (saved: ColumnOrderState, defaultColumnOrder: ColumnOrderState): ColumnOrderState => {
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

  const [columnOrder, setColumnOrder] = useState<ColumnOrderState>(() => {
    try {
      const saved = localStorage.getItem(`${storageKey}-columnOrder`);
      return saved ? mergeColumnOrder(JSON.parse(saved) as ColumnOrderState, defaultColumnOrder) : defaultColumnOrder;
    } catch {
      return defaultColumnOrder;
    }
  });

  const [columnVisibility, setColumnVisibility] = useState<ColumnVisibilityState>(() => {
    try {
      const saved = localStorage.getItem(`${storageKey}-columnVisibility`);
      if (!saved) {
        return defaultColumnVisibility;
      }
      return { ...defaultColumnVisibility, ...(JSON.parse(saved) as ColumnVisibilityState) };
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

  const [globalFilter, setGlobalFilter] = useState<string>(() => {
    if (!persistGlobalFilter) {
      return '';
    }
    try {
      return localStorage.getItem(`${storageKey}-globalFilter`) ?? '';
    } catch {
      return '';
    }
  });

  const [density, setDensity] = useState<TableDensity>(() => {
    try {
      return (localStorage.getItem(`${storageKey}-density`) as TableDensity) || 'comfortable';
    } catch {
      return 'comfortable';
    }
  });

  const [columnFilters, setColumnFiltersState] = useState<ColumnFiltersState>(() => {
    if (!persistFilters) {
      return [];
    }
    try {
      const saved = localStorage.getItem(`${storageKey}_columnFilters`);
      if (!saved) {
        return [];
      }
      const filters = normalizePersistedColumnFilters(JSON.parse(saved) as ColumnFiltersState, persistedMultiSelectIds);
      return normalizeColumnFilters ? normalizeColumnFilters(filters) : filters;
    } catch {
      return [];
    }
  });

  const setColumnFilters = useCallback<Dispatch<SetStateAction<ColumnFiltersState>>>(
    (updater) => {
      setColumnFiltersState((previous) => {
        const next = typeof updater === 'function' ? updater(previous) : updater;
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
        const parsed = JSON.parse(saved) as ColumnFiltersState;
        return Array.isArray(parsed) && parsed.length > 0;
      }
    } catch {
      // ignore
    }
    return false;
  });

  const [showGlobalFilter, setShowGlobalFilter] = useState(() => !!globalFilter);

  const [pagination, setPagination] = useState<PaginationState>(() => {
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
    if (isLoadingPage) {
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

  const onPaginationChange = (updater: PaginationState | ((prev: PaginationState) => PaginationState)) => {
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

  const [sorting, setSorting] = useState<SortingState>(() => {
    if (persistSorting) {
      try {
        const saved = localStorage.getItem(`${storageKey}-sorting`);
        return saved ? (JSON.parse(saved) as SortingState) : defaultSorting;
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
    if (!persistFilters) {
      return;
    }
    try {
      localStorage.setItem(`${storageKey}_columnFilters`, JSON.stringify(columnFilters));
    } catch {
      // ignore
    }
  }, [columnFilters, persistFilters, storageKey]);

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
    if (!persistGlobalFilter) {
      return;
    }
    try {
      localStorage.setItem(`${storageKey}-globalFilter`, globalFilter ?? '');
    } catch {
      // ignore
    }
  }, [globalFilter, persistGlobalFilter, storageKey]);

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

  const onDensityChange = (updater: TableDensity | ((prev: TableDensity) => TableDensity)) => {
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
