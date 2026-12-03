import React, { type JSX, useCallback, useMemo } from 'react';

import { useTheme } from '@mui/material';
import { Button, TableColumnType } from '@terraware/web-components';

import Card from 'src/components/common/Card';
import Table from 'src/components/common/table';
import CellRenderer from 'src/components/common/table/TableCellRenderer';
import { RendererProps } from 'src/components/common/table/types';
import { useLocalization } from 'src/providers';
import {
  PlantingSiteHistoryEventPayload,
  useListPlantingSiteHistoryEventsQuery,
} from 'src/queries/generated/plantingSites';

import PlantingSiteMapDownload from './PlantingSiteMapDownload';

type PlantingSiteHistoryCardProps = {
  plantingSiteId: number;
  onView: (historyId: number, date: string) => void;
};

const centeredActionHeader = {
  textAlign: 'center',
  '& .MuiTableSortLabel-root': {
    position: 'relative',
    '& [aria-roledescription="sortable"]': { position: 'absolute', right: '100%', marginLeft: 0 },
    '& .MuiTableSortLabel-icon': { position: 'absolute', left: '100%' },
  },
} as const;

const PlantingSiteHistoryCard = ({ plantingSiteId, onView }: PlantingSiteHistoryCardProps): JSX.Element | null => {
  const theme = useTheme();
  const { strings } = useLocalization();
  const { currentData } = useListPlantingSiteHistoryEventsQuery(plantingSiteId);

  const columns = useMemo(
    (): TableColumnType[] => [
      { key: 'date', name: strings.DATE, type: 'date' },
      { key: 'event', name: strings.EVENT, type: 'string' },
      { key: 'user', name: strings.USER, type: 'string' },
      { key: 'actions', name: strings.VIEW, type: 'string', sx: centeredActionHeader },
      { key: 'download', name: strings.DOWNLOAD, type: 'string', sx: centeredActionHeader },
    ],
    [strings]
  );

  const eventLabel = useCallback(
    (type: PlantingSiteHistoryEventPayload['type']): string => {
      switch (type) {
        case 'Created':
          return strings.CREATED;
        case 'Edited':
          return strings.EDITED;
      }
    },
    [strings]
  );

  const rows = useMemo(
    () =>
      (currentData?.events ?? []).map((event) => ({
        date: event.date,
        event: eventLabel(event.type),
        id: event.historyId,
        user: event.editedByName ?? '',
      })),
    [currentData?.events, eventLabel]
  );

  const renderCell = useCallback(
    (props: RendererProps<(typeof rows)[number]>) => (
      <CellRenderer
        {...props}
        sx={props.column.key === 'actions' || props.column.key === 'download' ? { textAlign: 'center' } : props.sx}
        value={
          props.column.key === 'actions' ? (
            <Button label={strings.VIEW} onClick={() => onView(props.row.id, props.row.date)} priority='ghost' />
          ) : props.column.key === 'download' ? (
            <PlantingSiteMapDownload plantingSiteId={plantingSiteId} historyId={props.row.id} />
          ) : (
            props.value
          )
        }
      />
    ),
    [onView, plantingSiteId, strings.VIEW]
  );

  if (!rows.length) {
    return null;
  }

  return (
    <Card flushMobile radius={theme.spacing(1)} style={{ marginTop: theme.spacing(2.5) }} title={strings.MAP_HISTORY}>
      <Table
        id='planting-site-history-table'
        columns={columns}
        rows={rows}
        Renderer={renderCell}
        orderBy='date'
        order='desc'
        isPresorted={false}
      />
    </Card>
  );
};

export default PlantingSiteHistoryCard;
