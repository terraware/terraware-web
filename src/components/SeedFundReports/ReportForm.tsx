import { type JSX, useCallback, useEffect, useState } from 'react';

import { Container, Grid, Typography, useTheme } from '@mui/material';
import { Checkbox, Textfield } from '@terraware/web-components';

import LocationSection from 'src/components/SeedFundReports/LocationSelection';
import ViewPhotos from 'src/components/SeedFundReports/ViewPhotos';
import OverviewItemCard from 'src/components/common/OverviewItemCard';
import SelectPhotos from 'src/components/common/Photos/SelectPhotos';
import useSeedFundReportPhotos from 'src/hooks/useSeedFundReportPhotos';
import strings from 'src/strings';
import { SeedFundReport, SeedFundReportNursery, SeedFundReportPlantingSite } from 'src/types/SeedFundReport';
import { SeedFundReportSeedBank } from 'src/types/SeedFundReport';
import useDeviceInfo from 'src/utils/useDeviceInfo';

const MAX_PHOTOS = 30;

export type ReportFormProps = {
  editable: boolean;
  draftReport: SeedFundReport;
  onChange?: (report: SeedFundReport) => void;
  onUpdateReport?: (field: string, value: any) => void;
  onUpdateLocation?: (
    index: number,
    field: string,
    value: any,
    location: 'seedBanks' | 'nurseries' | 'plantingSites'
  ) => void;
  onUpdateWorkers?: (
    index: number,
    workersField: string,
    value: any,
    location: 'seedBanks' | 'nurseries' | 'plantingSites'
  ) => void;
  onPhotosChanged?: (photos: File[]) => void;
  onPhotoRemove?: (id: number) => void;
  reportNurseries?: SeedFundReportNursery[];
  reportPlantingSites?: SeedFundReportPlantingSite[];
  reportSeedBanks?: SeedFundReportSeedBank[];
  validate?: boolean;
};

export default function ReportForm(props: ReportFormProps): JSX.Element {
  const {
    editable,
    draftReport,
    onUpdateReport,
    onUpdateLocation,
    onUpdateWorkers,
    onPhotosChanged,
    onPhotoRemove,
    reportNurseries,
    reportPlantingSites,
    reportSeedBanks,
    validate,
  } = props;

  const theme = useTheme();
  const { isMobile, isTablet } = useDeviceInfo();

  const [summaryOfProgress, setSummaryOfProgress] = useState(draftReport.summaryOfProgress ?? '');
  const [projectNotes, setProjectNotes] = useState(draftReport.notes ?? '');
  const [photoCount, setPhotoCount] = useState(0);

  const { photos } = useSeedFundReportPhotos(draftReport.id);

  const infoCardStyle = {
    padding: 0,
  };

  const sectionStyles = {
    padding: 0,
    marginLeft: theme.spacing(3),
    borderBottom: `solid 1px ${theme.palette.TwClrBrdrTertiary}`,
  };

  // We check the project name because a project can be deleted, and if that happens the ID will not be present
  const isProjectReport = !!draftReport.projectName;

  useEffect(() => {
    setPhotoCount(photos.length);
  }, [photos]);

  const handleAddRemoveLocation = useCallback(
    (selected: boolean, index: number, location: 'seedBanks' | 'nurseries' | 'plantingSites') => {
      if (onUpdateLocation) {
        onUpdateLocation(index, 'selected', selected, location);
      }
    },
    [onUpdateLocation]
  );

  const smallItemGridWidth = () => (isMobile ? 12 : 4);
  const mediumItemGridWidth = () => (isMobile || isTablet ? 12 : 8);

  const LocationCheckbox = useCallback(
    (
      name: string,
      selected: boolean,
      id: string,
      index: number,
      location: 'seedBanks' | 'nurseries' | 'plantingSites'
    ) => {
      if (isProjectReport) {
        return <Typography variant={'h6'}>{name}</Typography>;
      }

      return (
        <Checkbox
          id={id}
          disabled={!editable}
          name={name}
          label={name}
          value={selected}
          onChange={(value) => handleAddRemoveLocation(value, index, location)}
        />
      );
    },
    [isProjectReport, editable, handleAddRemoveLocation]
  );

  return (
    <Grid
      container
      spacing={theme.spacing(3)}
      sx={{
        borderRadius: theme.spacing(3),
        padding: theme.spacing(3),
        margin: 0,
        width: 'fit-content',
        backgroundColor: theme.palette.TwClrBg,
      }}
    >
      <Grid size={12}>
        <Typography
          sx={{
            fontSize: '20px',
            fontWeight: 600,
          }}
        >
          {strings.PROJECT_INFORMATION}
        </Typography>
      </Grid>
      <Grid size={12}>
        <OverviewItemCard
          isEditable={false}
          title={strings.ORGANIZATION}
          contents={draftReport.organizationName ?? ''}
          sx={infoCardStyle}
        />
      </Grid>
      <Grid size={smallItemGridWidth()}>
        <OverviewItemCard
          isEditable={false}
          title={strings.SEED_BANKS}
          contents={`${draftReport?.seedBanks?.filter((sb) => sb.selected)?.length}` || '0'}
          sx={infoCardStyle}
        />
      </Grid>
      <Grid size={smallItemGridWidth()}>
        <OverviewItemCard
          isEditable={false}
          title={strings.NURSERIES}
          contents={`${draftReport?.nurseries?.filter((n) => n.selected)?.length}` || '0'}
          sx={infoCardStyle}
        />
      </Grid>
      <Grid size={smallItemGridWidth()}>
        <OverviewItemCard
          isEditable={false}
          title={strings.PLANTING_SITES}
          contents={`${draftReport?.plantingSites?.filter((ps) => ps.selected)?.length}` || '0'}
          sx={infoCardStyle}
        />
      </Grid>
      <Grid size={mediumItemGridWidth()}>
        <Textfield
          label={strings.SUMMARY_OF_PROGRESS_REQUIRED}
          placeholder={strings.SUMMARY_OF_PROGRESS_DESCRIPTION}
          id='summary-of-progress'
          type='textarea'
          display={!editable}
          preserveNewlines={true}
          value={summaryOfProgress}
          onChange={(value) => {
            setSummaryOfProgress(value as string);
            if (onUpdateReport) {
              onUpdateReport('summaryOfProgress', value);
            }
          }}
          errorText={validate && !draftReport.summaryOfProgress ? strings.REQUIRED_FIELD : ''}
          tooltipTitle={strings.REPORT_SUMMARY_OF_PROGRESS_INFO}
        />
      </Grid>
      <Grid size={mediumItemGridWidth()}>
        <Textfield
          label={strings.PROJECT_NOTES}
          id='notes'
          type='textarea'
          display={!editable}
          preserveNewlines={true}
          value={projectNotes}
          onChange={(value) => {
            setProjectNotes(value as string);
            if (onUpdateReport) {
              onUpdateReport('notes', value);
            }
          }}
        />
        {editable && (
          <Typography
            color={theme.palette.TwClrTxtSecondary}
            sx={{
              fontSize: '14px',
              fontWeight: 400,
              marginTop: theme.spacing(0.5),
            }}
          >
            {strings.NOTE_ANY_ISSUES}
          </Typography>
        )}
        <Grid size={12}>
          <Typography
            sx={{
              fontSize: '20px',
              fontWeight: 600,
              marginTop: 4,
            }}
          >
            {strings.PROJECT_PHOTOS}
          </Typography>
        </Grid>
        <ViewPhotos
          reportId={draftReport.id}
          onPhotoRemove={(id) => {
            setPhotoCount(photoCount - 1);
            if (onPhotoRemove) {
              onPhotoRemove(id);
            }
          }}
          editable={editable}
        />
        {editable && onPhotosChanged && (
          <Container maxWidth={false}>
            <SelectPhotos
              onPhotosChanged={onPhotosChanged}
              multipleSelection={true}
              maxPhotos={MAX_PHOTOS - photoCount}
              description={
                strings.PHOTOS_TO_UPLOAD +
                ' ' +
                strings.formatString(strings.PHOTOS_TO_UPLOAD_LIMIT, MAX_PHOTOS - photoCount).toString() +
                ':'
              }
            />
          </Container>
        )}
      </Grid>
      <Grid size={12}>
        <Typography
          sx={{
            fontSize: '20px',
            fontWeight: 600,
          }}
        >
          {strings.SEED_BANKS}
        </Typography>
      </Grid>
      <Grid container size={12}>
        {reportSeedBanks ? (
          reportSeedBanks.map((seedbank, index) => (
            <Grid
              key={index}
              container
              spacing={theme.spacing(3)}
              size={12}
              sx={{
                margin: 0,
              }}
            >
              {index !== 0 && <Grid sx={sectionStyles} size={12} />}
              <Grid size={12}>
                {LocationCheckbox(seedbank.name, seedbank.selected, `seedbank-${index}`, index, 'seedBanks')}
              </Grid>
              {seedbank.selected && (
                <LocationSection
                  editable={editable}
                  location={seedbank}
                  onUpdateLocation={(field, value) =>
                    onUpdateLocation && onUpdateLocation(index, field, value, 'seedBanks')
                  }
                  onUpdateWorkers={(field, value) =>
                    onUpdateWorkers && onUpdateWorkers(index, field, value, 'seedBanks')
                  }
                  locationType='seedBank'
                  validate={validate}
                  projectName={draftReport.projectName}
                />
              )}
            </Grid>
          ))
        ) : (
          <Typography
            sx={{
              marginLeft: theme.spacing(3),
            }}
          >
            {strings.REPORT_NO_SEEDBANKS}
          </Typography>
        )}
      </Grid>
      <Grid size={12}>
        <Typography
          sx={{
            fontSize: '20px',
            fontWeight: 600,
          }}
        >
          {strings.NURSERIES}
        </Typography>
      </Grid>
      <Grid container size={12}>
        {reportNurseries ? (
          reportNurseries.map((nursery, index) => (
            <Grid
              key={index}
              container
              spacing={theme.spacing(3)}
              size={12}
              sx={{
                margin: 0,
              }}
            >
              {index !== 0 && <Grid sx={sectionStyles} size={12} />}
              <Grid size={12}>
                {LocationCheckbox(nursery.name, nursery.selected, `nursery-${index}`, index, 'nurseries')}
              </Grid>
              {nursery.selected && (
                <LocationSection
                  editable={editable}
                  location={nursery}
                  onUpdateLocation={(field, value) =>
                    onUpdateLocation && onUpdateLocation(index, field, value, 'nurseries')
                  }
                  onUpdateWorkers={(field, value) =>
                    onUpdateWorkers && onUpdateWorkers(index, field, value, 'nurseries')
                  }
                  locationType='nursery'
                  validate={validate}
                  projectName={draftReport.projectName}
                />
              )}
            </Grid>
          ))
        ) : (
          <Typography
            sx={{
              marginLeft: theme.spacing(3),
            }}
          >
            {strings.REPORT_NO_NURSERIES}
          </Typography>
        )}
      </Grid>

      <Grid size={12}>
        <Typography
          sx={{
            fontSize: '20px',
            fontWeight: 600,
          }}
        >
          {strings.PLANTING_SITES}
        </Typography>
      </Grid>
      <Grid container size={12}>
        {reportPlantingSites ? (
          reportPlantingSites.map((plantingSite, index) => (
            <Grid
              key={index}
              container
              spacing={theme.spacing(3)}
              size={12}
              sx={{
                margin: 0,
              }}
            >
              {index !== 0 && <Grid sx={sectionStyles} size={12} />}
              <Grid size={12}>
                {LocationCheckbox(
                  plantingSite.name,
                  plantingSite.selected,
                  `planting-site-${index}`,
                  index,
                  'plantingSites'
                )}
              </Grid>
              {plantingSite.selected && (
                <LocationSection
                  editable={editable}
                  location={plantingSite}
                  onUpdateLocation={(field, value) =>
                    onUpdateLocation && onUpdateLocation(index, field, value, 'plantingSites')
                  }
                  onUpdateWorkers={(field, value) =>
                    onUpdateWorkers && onUpdateWorkers(index, field, value, 'plantingSites')
                  }
                  locationType='plantingSite'
                  validate={validate}
                />
              )}
            </Grid>
          ))
        ) : (
          <Typography
            sx={{
              marginLeft: theme.spacing(3),
            }}
          >
            {strings.REPORT_NO_PLANTING_SITES}
          </Typography>
        )}
      </Grid>
    </Grid>
  );
}
