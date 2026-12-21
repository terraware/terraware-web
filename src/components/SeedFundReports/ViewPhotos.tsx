import { type JSX, useEffect, useState } from 'react';

import { Box, useTheme } from '@mui/material';
import { Button, ViewPhotosDialog } from '@terraware/web-components';

import ThumbnailImage from 'src/components/common/ThumbnailImage';
import { API_PATHS } from 'src/constants';
import useSeedFundReportPhotos from 'src/hooks/useSeedFundReportPhotos';
import strings from 'src/strings';
import { SeedFundReportPhoto } from 'src/types/SeedFundReport';
import useDeviceInfo from 'src/utils/useDeviceInfo';
import useSnackbar from 'src/utils/useSnackbar';

type PhotosSectionProps = {
  reportId: number;
  onPhotoRemove?: (id: number) => void;
  editable: boolean;
};

type ReportPhotoWithUrl = SeedFundReportPhoto & { url: string };

export default function ViewPhotos({ reportId, onPhotoRemove, editable }: PhotosSectionProps): JSX.Element {
  const theme = useTheme();
  const snackbar = useSnackbar();
  const [photos, setPhotos] = useState<ReportPhotoWithUrl[]>([]);
  const [photosModalOpened, setPhotosModalOpened] = useState(false);
  const [selectedSlide, setSelectedSlide] = useState(0);
  const { isMobile } = useDeviceInfo();

  const { photos: fetchedPhotos, isError } = useSeedFundReportPhotos(reportId);

  useEffect(() => {
    setPhotos(
      fetchedPhotos.map((photo) => ({
        ...photo,
        url: API_PATHS.SEED_FUND_REPORT_PHOTO.replace('{reportId}', reportId.toString()).replace(
          '{photoId}',
          photo.id.toString()
        ),
      }))
    );
  }, [fetchedPhotos, reportId]);

  useEffect(() => {
    if (isError) {
      snackbar.toastError();
    }
  }, [isError, snackbar]);

  const closeHandler = () => {
    setPhotosModalOpened(false);
    setSelectedSlide(0);
  };

  const removePhoto = (id: number, index: number) => {
    photos.splice(index, 1);
    if (onPhotoRemove) {
      onPhotoRemove(id);
    }
  };

  return (
    <>
      <ViewPhotosDialog
        photos={photos.map((photo) => ({ url: photo.url }))}
        open={photosModalOpened}
        onClose={closeHandler}
        initialSelectedSlide={selectedSlide}
        title={strings.PHOTOS}
      />
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          flexDirection: 'row',
        }}
      >
        {photos.map((photo, index) => (
          <Box
            key={index}
            sx={{
              display: 'flex',
              position: 'relative',
              height: 122,
              width: 122,
              marginRight: isMobile ? 2 : 3,
              marginTop: 1,
              border: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
              cursor: 'pointer',
            }}
          >
            {editable && (
              <Button
                icon='iconTrashCan'
                onClick={() => removePhoto(photo.id, index)}
                size='small'
                style={{
                  position: 'absolute',
                  top: -10,
                  right: -10,
                  backgroundColor: theme.palette.TwClrBgDanger,
                }}
              />
            )}
            <ThumbnailImage
              src={`${photo.url}?maxHeight=120&maxWidth=120`}
              alt={`${index}`}
              onClick={() => {
                setSelectedSlide(index);
                setPhotosModalOpened(true);
              }}
              style={{
                margin: 'auto auto',
                objectFit: 'contain',
                display: 'flex',
                maxWidth: '120px',
                maxHeight: '120px',
              }}
            />
          </Box>
        ))}
      </Box>
    </>
  );
}
