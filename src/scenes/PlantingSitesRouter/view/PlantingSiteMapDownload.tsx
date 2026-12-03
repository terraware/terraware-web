import React, { useState } from 'react';

import { IconButton, Tooltip } from '@mui/material';
import { Button, DropdownItem, Icon, Popover } from '@terraware/web-components';

import { useLocalization } from 'src/providers';
import {
  DownloadPlantingSiteMapApiArg,
  PlantingSitePayload,
  useLazyDownloadCurrentPlantingSiteMapQuery,
  useLazyDownloadPlantingSiteMapQuery,
} from 'src/queries/generated/plantingSites';
import { downloadBlob } from 'src/utils/downloadZipFile';
import useSnackbar from 'src/utils/useSnackbar';

const formats: { label: string; value: DownloadPlantingSiteMapApiArg['format']; extension: string }[] = [
  { label: 'KML', value: 'Kml', extension: 'kml' },
  { label: 'GeoJSON', value: 'GeoJson', extension: 'zip' },
  { label: 'Shapefile', value: 'Shapefile', extension: 'zip' },
];

type PlantingSiteMapDownloadProps = {
  plantingSiteId: number;
  historyId?: number;
  map?: Pick<PlantingSitePayload, 'areaHa' | 'boundary'>;
};

const PlantingSiteMapDownload = ({ plantingSiteId, historyId, map }: PlantingSiteMapDownloadProps) => {
  const { strings } = useLocalization();
  const snackbar = useSnackbar();
  const [anchorElement, setAnchorElement] = useState<HTMLElement | null>(null);
  const [downloadCurrentMap, { isFetching: isFetchingCurrent }] = useLazyDownloadCurrentPlantingSiteMapQuery();
  const [downloadHistoryMap, { isFetching: isFetchingHistory }] = useLazyDownloadPlantingSiteMapQuery();
  const isDownloading = isFetchingCurrent || isFetchingHistory;

  if (
    historyId === undefined &&
    (typeof map?.areaHa !== 'number' || !map.boundary?.coordinates.some(([outerRing]) => !!outerRing?.length))
  ) {
    return null;
  }

  const download = async (item: DropdownItem) => {
    setAnchorElement(null);
    const format = formats.find(({ value }) => value === item.value);
    if (!format) {
      return;
    }

    const params = { id: plantingSiteId, format: format.value };
    const request = historyId === undefined ? downloadCurrentMap(params) : downloadHistoryMap({ ...params, historyId });
    try {
      const { data, error, isError } = await request;
      if (!isError && data instanceof Blob) {
        const versionSuffix = historyId === undefined ? '' : `-version-${historyId}`;
        downloadBlob(`planting-site-${plantingSiteId}${versionSuffix}.${format.extension}`, data);
      } else {
        snackbar.toastError(
          error && 'status' in error && error.status === 409 ? strings.MAP_VERSION_INCOMPLETE : undefined
        );
      }
    } catch {
      snackbar.toastError();
    } finally {
      request.unsubscribe();
    }
  };

  return (
    <>
      {historyId === undefined ? (
        <Button
          icon='iconExport'
          label={strings.DOWNLOAD_CURRENT_MAP}
          onClick={(event) => setAnchorElement(event?.currentTarget ?? null)}
          priority='ghost'
        />
      ) : (
        <Tooltip title={strings.DOWNLOAD}>
          <IconButton
            aria-label={strings.DOWNLOAD}
            onClick={(event) => setAnchorElement(event.currentTarget)}
            size='small'
          >
            <Icon name='iconExport' style={{ width: 20, height: 20 }} />
          </IconButton>
        </Tooltip>
      )}
      <Popover
        anchorElement={anchorElement}
        handleClick={(item) => void download(item)}
        sections={[isDownloading ? formats.map((format) => ({ ...format, disabled: true })) : formats]}
        setAnchorElement={setAnchorElement}
      />
    </>
  );
};

export default PlantingSiteMapDownload;
