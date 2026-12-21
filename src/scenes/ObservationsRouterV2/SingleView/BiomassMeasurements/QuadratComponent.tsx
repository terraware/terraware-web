import { Box, Typography, useTheme } from '@mui/material';

import { useLocalization } from 'src/providers';
import MonitoringPlotPhotos from 'src/scenes/ObservationsRouterV2/SingleView/MonitoringPlotPhotos';
import { ObservationMonitoringPlotPosition, getQuadratLabel } from 'src/types/Observations';
import { isMonitoringPlotObserved } from 'src/utils/observation';

import QuadratSpeciesEditableTable from './QuadratSpeciesEditableTable';
import useBiomassPlot from './useBiomassPlot';

type QuadratComponentProps = {
  position: ObservationMonitoringPlotPosition;
};

const QuadratComponent = ({ position }: QuadratComponentProps) => {
  const theme = useTheme();
  const { strings } = useLocalization();

  const { biomassMeasurement: biomassMeasurements, monitoringPlot, observationId } = useBiomassPlot();

  return (
    <Box>
      <Typography
        color={theme.palette.TwClrTxt}
        sx={{
          fontSize: '20px',
          lineHeight: '28px',
          fontWeight: 600,
          paddingBottom: 2,
        }}
      >
        {getQuadratLabel(position, strings)}
      </Typography>
      <Box
        sx={{
          display: 'flex',
        }}
      >
        <MonitoringPlotPhotos
          observationId={observationId}
          monitoringPlotId={Number(monitoringPlot?.monitoringPlotId)}
          photos={monitoringPlot?.photos
            ?.filter((photo) => photo.type === 'Quadrat' && photo.position === position)
            ?.filter((pic, index) => index === 0)}
        />
        <Box>
          <Typography
            color={theme.palette.TwClrTxt}
            sx={{
              fontSize: '14px',
              lineHeight: '28px',
              fontWeight: 400,
            }}
          >
            {strings.DESCRIPTION_NOTES}
          </Typography>
          <Typography
            color={theme.palette.TwClrTxt}
            sx={{
              fontSize: '16px',
              lineHeight: '24px',
              fontWeight: 500,
            }}
          >
            {biomassMeasurements?.quadrats.find((quad) => quad.position === position)?.description}
          </Typography>
        </Box>
      </Box>
      {position && (
        <QuadratSpeciesEditableTable
          editable={isMonitoringPlotObserved(monitoringPlot)}
          species={biomassMeasurements?.quadrats.find((quad) => quad.position === position)?.species}
          position={position}
        />
      )}
    </Box>
  );
};

export default QuadratComponent;
