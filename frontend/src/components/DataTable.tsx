import {
  columnFilteringFeature,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type RowData,
  type SortingState,
} from '@tanstack/react-table'
import { ArrowDown, ArrowUp, ChevronsUpDown, Search } from 'lucide-react'
import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { cn } from '@/lib/cn'
import { Empty } from './states'
import { Button } from './ui/button'
import { Input } from './ui/field'

export const PAGE_SIZE = 50

export const tableFeatureSet = tableFeatures({
  rowSortingFeature,
  columnFilteringFeature,
  globalFilteringFeature,
  rowPaginationFeature,
  sortedRowModel: createSortedRowModel(),
  filteredRowModel: createFilteredRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
})

export type Column<T extends RowData> = ColumnDef<typeof tableFeatureSet, T, unknown>

const collator = new Intl.Collator('en-US', { sensitivity: 'base', numeric: true })

/** Text in alphabetical order, ignoring case. Blanks must be `undefined`, so they sort last. */
export function compareText(
  a: { getValue: (id: string) => unknown },
  b: { getValue: (id: string) => unknown },
  columnId: string,
) {
  return collator.compare(String(a.getValue(columnId)), String(b.getValue(columnId)))
}

type Props<T extends RowData> = {
  /** Plural, as in "No organizations yet" */
  name: string
  rows: T[]
  columns: Column<T>[]
  /** The text of a row that the search box looks through */
  searchText: (row: T) => (string | null)[]
  initialSort: { id: string; desc: boolean }
  /** Extra filters, shown beside the search box */
  filters?: ReactNode
  /** How many records there are before those filters. Left out when there are none. */
  total?: number
  /** The names the filters use in the address, cleared along with the search */
  filterKeys?: string[]
  /** Said when there is nothing at all, with what to do next */
  emptyAction?: ReactNode
}

/**
 * Search, sorting and the page are kept in the address, so the Back button and
 * a refresh return to the same view.
 */
export function DataTable<T extends RowData>(props: Props<T>) {
  const { name, rows, columns, searchText, initialSort } = props
  const [params, setParams] = useSearchParams()

  const search = params.get('q') ?? ''
  const sortId = params.get('sort')
  const knownSort = columns.some((column) => column.id === sortId)
  const sorting: SortingState = [
    knownSort ? { id: sortId!, desc: params.get('dir') === 'desc' } : initialSort,
  ]
  const wantedPage = Math.max(1, Math.floor(Number(params.get('page'))) || 1)

  function update(changes: Record<string, string | null>) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value)
          else next.delete(key)
        }
        return next
      },
      // flushSync keeps the cursor in place while typing in the search box
      { replace: true, flushSync: true },
    )
  }

  const needle = search.trim().toLowerCase()
  const matching = needle
    ? rows.filter((row) => searchText(row).some((text) => text?.toLowerCase().includes(needle)))
        .length
    : rows.length
  const pages = Math.max(1, Math.ceil(matching / PAGE_SIZE))
  const page = Math.min(wantedPage, pages)

  const table = useTable({
    features: tableFeatureSet,
    columns,
    data: rows,
    state: {
      sorting,
      globalFilter: needle,
      pagination: { pageIndex: page - 1, pageSize: PAGE_SIZE },
    },
    globalFilterFn: (row, _columnId, value: string) =>
      searchText(row.original as T).some((text) => text?.toLowerCase().includes(value)),
    // The filter looks at the whole row, so one column is enough to run it
    getColumnCanGlobalFilter: (column) => column.id === columns[0].id,
    onSortingChange: (updater) => {
      const [next] = typeof updater === 'function' ? updater(sorting) : updater
      update({ sort: next.id, dir: next.desc ? 'desc' : 'asc', page: null })
    },
    enableSortingRemoval: false,
    enableMultiSort: false,
    autoResetPageIndex: false,
  })

  const shown = table.getRowModel().rows
  const clear = () =>
    update(Object.fromEntries(['q', 'page', ...(props.filterKeys ?? [])].map((key) => [key, null])))
  const first = (page - 1) * PAGE_SIZE

  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-4">
        <div className="relative w-80">
          <Search size={16} aria-hidden className="text-quiet absolute top-3 left-3" />
          <Input
            type="search"
            aria-label={`Search ${name}`}
            placeholder={`Search ${name}`}
            className="pl-9"
            value={search}
            onChange={(event) => update({ q: event.target.value, page: null })}
          />
        </div>
        {props.filters}
      </div>

      <div className="shadow-panel overflow-x-auto rounded-2xl bg-white px-2 py-1">
        {(props.total ?? rows.length) === 0 ? (
          <Empty title={`No ${name} yet`}>{props.emptyAction}</Empty>
        ) : matching === 0 ? (
          <Empty title={`No ${name} match your search`}>
            <Button variant="secondary" onClick={clear}>
              {props.filterKeys ? 'Clear search and filter' : 'Clear search'}
            </Button>
          </Empty>
        ) : (
          <table className="w-full border-collapse text-left">
            <thead>
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => {
                    const sorted = header.column.getIsSorted()
                    const Arrow =
                      sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ChevronsUpDown
                    const meta = header.column.columnDef.meta as ColumnMeta | undefined
                    const sortable = header.column.getCanSort()
                    return (
                      <th
                        key={header.id}
                        scope="col"
                        aria-sort={
                          sorted ? (sorted === 'asc' ? 'ascending' : 'descending') : undefined
                        }
                        className={cn(
                          'text-quiet px-3 py-2 text-[13px] font-semibold',
                          meta?.className,
                        )}
                      >
                        {sortable ? (
                          <button
                            type="button"
                            className={cn(
                              'hover:text-ink inline-flex items-center gap-1.5 rounded py-1',
                              sorted && 'text-ink',
                            )}
                            onClick={header.column.getToggleSortingHandler()}
                          >
                            <table.FlexRender header={header} />
                            <Arrow size={13} aria-hidden />
                          </button>
                        ) : (
                          <table.FlexRender header={header} />
                        )}
                      </th>
                    )
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {shown.map((row) => (
                <tr key={row.id} className="border-hair hover:bg-page border-t">
                  {row.getAllCells().map((cell) => {
                    const meta = cell.column.columnDef.meta as ColumnMeta | undefined
                    return (
                      <td key={cell.id} className={cn('px-3 py-2.5', meta?.className)}>
                        <table.FlexRender cell={cell} />
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {matching > 0 && (
        <div className="text-quiet mt-3 flex items-center justify-between text-[13px]">
          <p aria-live="polite">
            <span className="num">
              {first + 1}-{first + shown.length}
            </span>{' '}
            of <span className="num">{matching}</span>
          </p>
          {pages > 1 && (
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="small"
                disabled={page === 1}
                onClick={() => update({ page: String(page - 1) })}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="small"
                disabled={page === pages}
                onClick={() => update({ page: String(page + 1) })}
              >
                Next
              </Button>
            </div>
          )}
        </div>
      )}
    </>
  )
}

export type ColumnMeta = { className?: string }
