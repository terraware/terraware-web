import { Box, Typography, useTheme } from '@mui/material';

import { useLocalization } from 'src/providers';
import { AcceleratorReportStatus } from 'src/types/AcceleratorReport';

import AcceleratorReportStatusBadge from './AcceleratorReportStatusBadge';
import ReportExportCheckbox, { reportExportUncheckedContentSx } from './ReportExportCheckbox';

const ReportStatusExportRow = ({ status, nonPartner }: { status: AcceleratorReportStatus; nonPartner?: boolean }) => {
  const theme = useTheme();
  const { strings } = useLocalization();

  return (
    <Box
      sx={[
        {
          alignItems: 'center',
          border: `1px solid ${theme.palette.TwClrBaseGray100}`,
          borderRadius: theme.spacing(1),
          display: 'flex',
          justifyContent: 'space-between',
          marginBottom: theme.spacing(3),
          padding: theme.spacing(2),
        },
        ...(Array.isArray(reportExportUncheckedContentSx)
          ? reportExportUncheckedContentSx
          : [reportExportUncheckedContentSx]),
      ]}
    >
      <ReportExportCheckbox section='status'>
        <Typography
          component='span'
          sx={{
            fontSize: '20px',
            fontWeight: 600,
          }}
        >
          {strings.STATUS}
        </Typography>
      </ReportExportCheckbox>
      <AcceleratorReportStatusBadge status={status} nonPartner={nonPartner} />
    </Box>
  );
};

export default ReportStatusExportRow;
