import { Box, Typography, useTheme } from '@mui/material';
import { Button } from '@terraware/web-components';

import { useLocalization } from 'src/providers';

type ReportExportActionsProps = {
  disabled: boolean;
  onCancel: () => void;
  onCsv?: () => void;
  onPrint: () => void;
};

export const ReportExportActions = ({ disabled, onCancel, onCsv, onPrint }: ReportExportActionsProps) => {
  const { strings } = useLocalization();
  return (
    <Box
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 1,
        justifyContent: 'flex-end',
      }}
    >
      <Button label={strings.CANCEL} onClick={onCancel} priority='secondary' size='medium' />
      {onCsv && (
        <Button disabled={disabled} label={strings.EXPORT_CSV} onClick={onCsv} priority='secondary' size='medium' />
      )}
      <Button disabled={disabled} label={strings.PRINT_REPORT} onClick={onPrint} size='medium' />
    </Box>
  );
};

export const ReportExportBanner = ({
  onSelectAll,
  onClearAll,
}: {
  onSelectAll: () => void;
  onClearAll: () => void;
}) => {
  const { strings } = useLocalization();
  const theme = useTheme();
  return (
    <Box
      sx={{
        alignItems: 'center',
        bgcolor: theme.palette.TwClrBgSuccessTertiary,
        border: `1px solid ${theme.palette.TwClrBrdrBrand}`,
        borderRadius: 1,
        display: 'flex',
        flexWrap: 'wrap',
        gap: 1,
        justifyContent: 'space-between',
        marginBottom: 3,
        padding: 2,
      }}
    >
      <Typography>
        <strong>{strings.SELECT_WHAT_TO_EXPORT}.</strong> {strings.ONLY_CHECKED_SECTIONS_AND_INDICATORS_ARE_INCLUDED}
      </Typography>
      <Box
        sx={{
          display: 'flex',
          gap: 1,
        }}
      >
        <Button label={strings.SELECT_ALL} onClick={onSelectAll} priority='ghost' size='small' />
        <Button label={strings.CLEAR_ALL} onClick={onClearAll} priority='ghost' size='small' />
      </Box>
    </Box>
  );
};
