import React, { type JSX } from 'react';

import { Box, Divider, Typography, useTheme } from '@mui/material';
import { Dropdown, DropdownItem } from '@terraware/web-components';

import { BotanicalCountry } from 'src/queries/search/botanicalCountries';
import strings from 'src/strings';
import { Country } from 'src/types/Country';

import { LocationEdit, LocationTarget } from './types';

type SetLocationStepProps = {
  targets: LocationTarget[];
  edits: Record<number, LocationEdit>;
  countries: Country[];
  botanicalCountries: BotanicalCountry[];
  locationsRequired: boolean;
  onChange: (targetKey: number, edit: LocationEdit) => void;
};

const SetLocationStep = ({
  targets,
  edits,
  countries,
  botanicalCountries,
  locationsRequired,
  onChange,
}: SetLocationStepProps): JSX.Element => {
  const theme = useTheme();

  const countryOptions: DropdownItem[] = countries.map((country) => ({ label: country.name, value: country.code }));
  const hasCountryMapping = botanicalCountries.some((bc) => bc.countryCode !== undefined);

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: theme.spacing(4),
        textAlign: 'left',
        padding: theme.spacing(2),
      }}
    >
      {targets.map((target, index) => {
        const edit = edits[target.key] ?? {};
        const botanicalCountryOptions: DropdownItem[] = edit.countryCode
          ? botanicalCountries
              .filter((bc) => !hasCountryMapping || bc.countryCode === edit.countryCode)
              .map((bc) => ({ label: bc.name, value: bc.code }))
          : [];
        return (
          <React.Fragment key={target.key}>
            {index > 0 && <Divider sx={{ borderColor: theme.palette.TwClrBrdrTertiary }} />}
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                gap: theme.spacing(3),
                maxWidth: '400px',
                width: '100%',
              }}
            >
              <Typography
                color={theme.palette.TwClrBaseBlack}
                sx={{
                  fontSize: '16px',
                  fontWeight: 600,
                }}
              >
                {target.name}
              </Typography>
              <Dropdown
                id={`country-${target.key}`}
                label={strings.COUNTRY}
                placeholder={strings.SELECT}
                options={countryOptions}
                selectedValue={edit.countryCode}
                onChange={(value: string) =>
                  onChange(target.key, { countryCode: value || undefined, botanicalCountryCode: undefined })
                }
                fullWidth
                required={locationsRequired}
                autocomplete
              />
              <Dropdown
                id={`botanical-country-${target.key}`}
                label={strings.BOTANICAL_COUNTRY}
                placeholder={strings.SELECT}
                options={botanicalCountryOptions}
                selectedValue={edit.botanicalCountryCode}
                onChange={(value: string) =>
                  onChange(target.key, { ...edit, botanicalCountryCode: value || undefined })
                }
                fullWidth
                required={locationsRequired}
                autocomplete
                disabled={!edit.countryCode}
              />
            </Box>
          </React.Fragment>
        );
      })}
    </Box>
  );
};

export default SetLocationStep;
