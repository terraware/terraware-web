import { type JSX, useCallback, useEffect, useMemo, useState } from 'react';

import { Box, Container, Grid, useTheme } from '@mui/material';
import { BusySpinner } from '@terraware/web-components';

import Page from 'src/components/Page';
import TextField from 'src/components/common/Textfield/Textfield';
import Button from 'src/components/common/button/Button';
import { APP_PATHS } from 'src/constants';
import { useOrganizationSpecies } from 'src/hooks/useOrganizationSpecies';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { useLocalization, useOrganization, useUser } from 'src/providers/hooks';
import { useCheckInMutation } from 'src/queries/generated/accessionsV1';
import { useLazyGetPendingAccessionsQuery } from 'src/queries/search/accessions';
import strings from 'src/strings';
import { Accession } from 'src/types/Accession';
import { SearchResponseElement } from 'src/types/Search';
import { getDateTimeDisplayValue } from 'src/utils/dateFormatter';
import { getAllSeedBanks } from 'src/utils/organization';
import useDeviceInfo from 'src/utils/useDeviceInfo';
import useSnackbar from 'src/utils/useSnackbar';
import useStateLocation from 'src/utils/useStateLocation';
import { useLocationTimeZone } from 'src/utils/useTimeZoneUtils';

import CheckInAllConfirmationDialog from './CheckInAllConfirmationDialog';

export default function CheckIn(): JSX.Element {
  const { activeLocale } = useLocalization();
  const { selectedOrganization } = useOrganization();
  const { findSpeciesById } = useOrganizationSpecies();
  const { isMobile } = useDeviceInfo();
  const locationTimeZone = useLocationTimeZone();
  const facilityNameToTz = useMemo(
    () =>
      Object.fromEntries(
        (selectedOrganization ? getAllSeedBanks(selectedOrganization) : []).map((sb) => [
          sb.name,
          locationTimeZone.get(sb).id,
        ])
      ),
    [selectedOrganization, locationTimeZone]
  );
  const theme = useTheme();
  const navigate = useSyncNavigate();
  const location = useStateLocation();
  const [pendingAccessions, setPendingAccessions] = useState<SearchResponseElement[] | null>();
  const snackbar = useSnackbar();
  const [checkInAllConfirmationDialogOpen, setCheckInAllConfirmationDialogOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const { isAllowed } = useUser();
  const userCanEdit = isAllowed('EDIT_ACCESSION', { organization: selectedOrganization });

  const [fetchPendingAccessions] = useLazyGetPendingAccessionsQuery();
  const [checkIn] = useCheckInMutation();
  const reloadData = useCallback(() => {
    const populatePendingAccessions = async () => {
      if (selectedOrganization) {
        try {
          const data = await fetchPendingAccessions(selectedOrganization.id).unwrap();
          setPendingAccessions(data);
        } catch {
          setPendingAccessions(null);
        }
      }
    };
    void populatePendingAccessions();
  }, [fetchPendingAccessions, selectedOrganization]);

  useEffect(() => {
    reloadData();
  }, [reloadData]);

  const checkInAccession = async (accession: Accession) => {
    if (accession) {
      try {
        await checkIn(accession.id).unwrap();
        reloadData();
        snackbar.toastSuccess(
          strings.formatString(strings.ACCESSION_NUMBER_CHECKED_IN, accession.accessionNumber.toString())
        );
      } catch (e) {
        // swallow error?
        snackbar.toastError();
      }
    }
  };

  const checkInAllAccessions = async () => {
    if (pendingAccessions) {
      try {
        setBusy(true);
        await Promise.all((pendingAccessions || []).map((accession) => checkIn(Number(accession.id)).unwrap()));
        setBusy(false);
        reloadData();
        setCheckInAllConfirmationDialogOpen(false);
        snackbar.toastSuccess(strings.ALL_ACCESSIONS_CHECKED_IN);
        navigate(APP_PATHS.ACCESSIONS);
      } catch (e) {
        setBusy(false);
        snackbar.toastError();
      }
    }
  };

  const transformPendingAccessions = () => {
    const accessionsById: Record<number, SearchResponseElement> = {};
    pendingAccessions?.forEach((accession) => {
      if (accessionsById[Number(accession.id)]) {
        accessionsById[Number(accession.id)] = {
          ...accessionsById[Number(accession.id)],
          bagNumber: `${accessionsById[Number(accession.id)].bagNumber as number}, ${accession.bagNumber as number}`,
        };
      } else {
        accessionsById[Number(accession.id)] = accession;
      }
    });

    return Object.values(accessionsById);
  };

  const getSubtitle = () => {
    if (pendingAccessions) {
      return strings.formatString(strings.ACCESSIONS_TO_BE_CHECKED_IN, pendingAccessions.length).toString();
    }
  };

  const goToAccession = (id: string) => {
    const accessionLocation = {
      pathname: APP_PATHS.ACCESSIONS2_ITEM.replace(':accessionId', id),
      state: { from: location.pathname },
    };
    navigate(accessionLocation);
  };

  const pendingAccessionsById = transformPendingAccessions();

  return (
    <Page
      title={strings.CHECKIN_ACCESSIONS}
      titleComponent='h4'
      description={getSubtitle()}
      crumbs={[
        {
          name: strings.ACCESSIONS,
          to: APP_PATHS.ACCESSIONS,
          replace: true,
        },
      ]}
      hierarchicalCrumbs={false}
      contentStyle={{ display: 'block' }}
      rightComponent={
        userCanEdit ? (
          <Button
            label={strings.CHECK_IN_ALL}
            onClick={() => setCheckInAllConfirmationDialogOpen(true)}
            size='medium'
            id='newAccession'
          />
        ) : undefined
      }
    >
      <CheckInAllConfirmationDialog
        open={checkInAllConfirmationDialogOpen}
        onCancel={() => setCheckInAllConfirmationDialogOpen(false)}
        onSubmit={() => void checkInAllAccessions()}
      />
      {busy && <BusySpinner withSkrim={true} />}
      <Container maxWidth={false} sx={{ padding: 0 }}>
        <Grid container spacing={3}>
          {pendingAccessionsById && (
            <Grid size={12}>
              {pendingAccessionsById.map((result) => {
                return (
                  <Grid
                    container
                    key={result.accessionNumber as string}
                    columns={16}
                    sx={{
                      backgroundColor: theme.palette.TwClrBg,
                      borderRadius: '24px',
                      padding: theme.spacing(3),
                      marginBottom: theme.spacing(3),
                      '&:last-of-type': {
                        marginBottom: 0,
                      },
                    }}
                  >
                    <Grid
                      size={isMobile ? 16 : 2}
                      sx={{
                        marginBottom: isMobile ? theme.spacing(3) : 0,
                      }}
                    >
                      {isMobile ? (
                        <Box
                          sx={{
                            display: 'flex',
                            justifyContent: 'space-between',
                          }}
                        >
                          <TextField
                            label={strings.ACCESSION}
                            id='accession'
                            type='text'
                            value={result.accessionNumber as string}
                            display={true}
                          />
                          <Button
                            onClick={() => goToAccession(result.id! as string)}
                            id='viewCollections'
                            label={strings.VIEW}
                            priority='secondary'
                            type='productive'
                          />
                          {userCanEdit && (
                            <Button
                              onClick={() => void checkInAccession(result as Accession)}
                              id='checkInCollection'
                              label={strings.CHECK_IN}
                              priority='secondary'
                              type='productive'
                            />
                          )}
                        </Box>
                      ) : (
                        <TextField
                          label={strings.ACCESSION}
                          id='accession'
                          type='text'
                          value={result.accessionNumber as string}
                          display={true}
                        />
                      )}
                    </Grid>
                    <Grid
                      size={isMobile ? 16 : 3}
                      sx={{
                        marginBottom: isMobile ? theme.spacing(3) : 0,
                      }}
                    >
                      <TextField
                        label={strings.SPECIES}
                        id='species'
                        type='text'
                        value={
                          findSpeciesById(Number(result.species_id))?.scientificName ?? (result.speciesName as string)
                        }
                        display={true}
                      />
                    </Grid>
                    <Grid
                      size={isMobile ? 16 : 3}
                      sx={{
                        marginBottom: isMobile ? theme.spacing(3) : 0,
                      }}
                    >
                      <TextField
                        label={strings.SITE_LOCATION}
                        id='location'
                        type='text'
                        value={result.collectionSiteName as string}
                        display={true}
                      />
                    </Grid>
                    <Grid
                      size={isMobile ? 16 : 2}
                      sx={{
                        marginBottom: isMobile ? theme.spacing(3) : 0,
                      }}
                    >
                      <TextField
                        label={strings.COLLECTION_TIME}
                        id='collected'
                        type='text'
                        value={getDateTimeDisplayValue(
                          new Date(result.collectedTime as string).getTime(),
                          facilityNameToTz[result.facility_name as string],
                          activeLocale
                        )}
                        display={true}
                      />
                    </Grid>
                    <Grid size={isMobile ? 16 : 2}>
                      <TextField
                        label={strings.RECEIVED_DATE}
                        id='received'
                        type='text'
                        value={result.receivedDate as string}
                        display={true}
                      />
                    </Grid>
                    {!isMobile && (
                      <Grid size={4}>
                        <Box
                          sx={{
                            height: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'flex-end',
                          }}
                        >
                          <Button
                            onClick={() => goToAccession(result.id! as string)}
                            id='viewCollections'
                            label={strings.VIEW}
                            priority='secondary'
                            type='productive'
                          />
                          {userCanEdit && (
                            <Button
                              onClick={() => void checkInAccession(result as Accession)}
                              id='checkInCollection'
                              label={strings.CHECK_IN}
                              priority='secondary'
                              type='productive'
                            />
                          )}
                        </Box>
                      </Grid>
                    )}
                  </Grid>
                );
              })}
            </Grid>
          )}
        </Grid>
      </Container>
    </Page>
  );
}
