import { type JSX, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router';

import { Box, Grid, Link as LinkMUI, Typography, useTheme } from '@mui/material';
import { Button, DropdownItem, Icon, Tabs } from '@terraware/web-components';
import { DateTime } from 'luxon';

import ConvertedValue from 'src/components/ConvertedValue';
import Page from 'src/components/Page';
import ProjectOverviewItemCard from 'src/components/ProjectOverviewItemCard';
import OptionsMenu from 'src/components/common/OptionsMenu';
import OverviewItemCard from 'src/components/common/OverviewItemCard';
import { APP_PATHS, VIABILITY_TEST_QUERY_PARAM } from 'src/constants';
import useAccession from 'src/hooks/useAccession';
import { useOrganizationSpecies } from 'src/hooks/useOrganizationSpecies';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { useLocalization, useUser } from 'src/providers';
import { useOrganization } from 'src/providers/hooks';
import { useCheckInMutation } from 'src/queries/generated/accessionsV1';
import { useUpdateAccessionMutation } from 'src/queries/generated/accessionsV2';
import strings from 'src/strings';
import { Accession } from 'src/types/Accession';
import { ViabilityTest } from 'src/types/Accession';
import { stateName } from 'src/types/Accession';
import { getUnitName, isUnitInPreferredSystem } from 'src/units';
import { getSeedBank } from 'src/utils/organization';
import useDeviceInfo from 'src/utils/useDeviceInfo';
import { useNumberFormatter } from 'src/utils/useNumberFormatter';
import useQuery from 'src/utils/useQuery';
import useSnackbar from 'src/utils/useSnackbar';
import useStateLocation, { getLocation } from 'src/utils/useStateLocation';
import useStickyTabs from 'src/utils/useStickyTabs';
import { useLocationTimeZone } from 'src/utils/useTimeZoneUtils';

import AccessionTimeInStatus from './AccessionTimeInStatus';
import DeleteAccessionModal from './edit/DeleteAccessionModal';
import EditLocationModal from './edit/EditLocationModal';
import EditStateModal from './edit/EditStateModal';
import EndDryingReminderModal from './edit/EndDryingReminderModal';
import QuantityModal from './edit/QuantityModal';
import ViabilityModal from './edit/ViabilityModal';
import Accession2History from './history/Accession2History';
import { INCLUDE_USED_UP_PARAM, speciesAccessionPath } from './speciesAccessionPaths';
import NewViabilityTestModal from './viabilityTesting/NewViabilityTestModal';
import ViabilityTestingPanel from './viabilityTesting/ViabilityTestingPanel';
import ViewViabilityTestModal from './viabilityTesting/ViewViabilityTestModal';
import DetailPanel from './view/DetailPanel';
import WithdrawSeedsModal from './withdraw/WithdrawSeedsModal';

export default function Accession2View(): JSX.Element {
  const { user, isAllowed } = useUser();
  const { selectedOrganization } = useOrganization();
  const { userPreferences } = useUser();
  const { accessionId, speciesId } = useParams<{ accessionId: string; speciesId: string }>();
  const { accession, refetch: refetchAccession } = useAccession(Number(accessionId));
  const { findSpeciesById } = useOrganizationSpecies();
  const [openEditLocationModal, setOpenEditLocationModal] = useState(false);
  const [openEditStateModal, setOpenEditStateModal] = useState(false);
  const [openEndDryingReminderModal, setOpenEndDryingReminderModal] = useState(false);
  const [openDeleteAccession, setOpenDeleteAccession] = useState(false);
  const [openWithdrawModal, setOpenWithdrawModal] = useState(false);
  const [openQuantityModal, setOpenQuantityModal] = useState(false);
  const [openViabilityModal, setOpenViabilityModal] = useState(false);
  const [openNewViabilityTest, setOpenNewViabilityTest] = useState(false);
  const [openViewViabilityTestModal, setOpenViewViabilityTestModal] = useState(false);
  const [selectedTest, setSelectedTest] = useState<ViabilityTest>();
  const [age, setAge] = useState<string | null>(null);
  const query = useQuery();
  const backTo = speciesId
    ? speciesAccessionPath(speciesId, undefined, query.get(INCLUDE_USED_UP_PARAM))
    : APP_PATHS.ACCESSIONS;
  const location = useStateLocation();
  const navigate = useSyncNavigate();
  const seededViabilityTestFromUrl = useRef(false);
  const [dryingRelativeDate, setDryingRelativeDate] = useState<string | null>(null);
  const snackbar = useSnackbar();
  const accessionAcl = { organization: selectedOrganization, accession };
  const userCanEdit = isAllowed('EDIT_ACCESSION', accessionAcl);
  const canDelete = isAllowed('DELETE_ACCESSION', accessionAcl);
  const { isMobile, isTablet } = useDeviceInfo();
  const theme = useTheme();
  const themeObj = useTheme();
  const { activeLocale } = useLocalization();
  const locationTimeZone = useLocationTimeZone();
  const numberFormatter = useNumberFormatter();
  const [updateAccession] = useUpdateAccessionMutation();
  const [checkIn] = useCheckInMutation();

  const hasPendingTests = useMemo(
    () => accession?.viabilityTests?.some((test) => test.testType !== 'Cut' && !test.endDate) || false,
    [accession]
  );

  const fullSizeButtonStyles = {
    width: '100%',
  };

  const addIconEnableStyles = {
    fill: theme.palette.TwClrIcnBrand,
    height: '20px',
    width: '20px',
  };

  const addIconDisabledStyles = {
    fill: theme.palette.TwClrBaseGray300,
    height: '20px',
    width: '20px',
  };

  const facilityId = accession?.facilityId;
  const seedBankTimeZone = useMemo(() => {
    const facility = facilityId && selectedOrganization ? getSeedBank(selectedOrganization, facilityId) : undefined;
    const tz = locationTimeZone.get(facility);
    return tz.id;
  }, [facilityId, selectedOrganization, locationTimeZone]);

  // TODO: Remove this hook once project assign endpoint correctly invalidates accession
  const reloadData = useCallback(() => {
    if (accessionId) {
      void refetchAccession();
    }
  }, [accessionId, refetchAccession]);

  const onProjectUnAssign = useCallback(async () => {
    if (!accession) {
      return;
    }
    const updatedAccession = { ...accession, projectId: undefined };
    try {
      await updateAccession({
        id: accession.id,
        updateAccessionRequestPayloadV2: updatedAccession,
      }).unwrap();
    } catch {
      snackbar.toastError();
    }
  }, [accession, snackbar, updateAccession]);

  useEffect(() => {
    if (activeLocale) {
      const today = DateTime.local().setZone(seedBankTimeZone);
      const seedCollectionDate = accession?.collectedDate
        ? DateTime.fromFormat(`${accession.collectedDate} ${seedBankTimeZone}`, 'yyyy-MM-dd z')
        : undefined;
      const accessionAgeDuration = seedCollectionDate ? today.diff(seedCollectionDate, 'months') : undefined;
      const accessionAge =
        accessionAgeDuration?.months !== undefined ? Math.trunc(accessionAgeDuration?.months) : undefined;
      if (accessionAge === undefined) {
        setAge(null);
      } else if (accessionAge < 1) {
        setAge(strings.AGE_VALUE_LESS_THAN_1_MONTH);
      } else if (accessionAge === 1) {
        setAge(strings.AGE_VALUE_1_MONTH);
      } else {
        setAge(strings.formatString(strings.AGE_VALUE_MONTHS, accessionAge) as string);
      }
    }
  }, [accession, activeLocale, seedBankTimeZone]);

  useEffect(() => {
    if (activeLocale) {
      if (accession?.dryingEndDate) {
        // luxon has no pseudo locales, use Korean for gibberish.
        const dateLocale = activeLocale === 'gx' ? 'ko' : activeLocale;
        const dryingDate = DateTime.fromFormat(
          `${accession.dryingEndDate} ${seedBankTimeZone}`,
          'yyyy-MM-dd z'
        ).setLocale(dateLocale);
        setDryingRelativeDate(dryingDate.toRelative());
      } else {
        setDryingRelativeDate(null);
      }
    }
  }, [accession, activeLocale, seedBankTimeZone]);

  const linkStyle = {
    color: themeObj.palette.TwClrTxtBrand,
    fontWeight: 500,
    textDecoration: 'none',
    cursor: 'pointer',
  };

  const checkInAccession = async () => {
    if (accession) {
      try {
        await checkIn(accession.id).unwrap();
        snackbar.toastSuccess(
          strings.formatString(strings.ACCESSION_NUMBER_CHECKED_IN, accession.accessionNumber.toString())
        );
      } catch (e) {
        // swallow error?
        snackbar.toastError();
      }
    }
  };

  const showValueAndConversion = (quantity: number, unit: string, isEstimated?: boolean) => {
    const formattedQuantity = numberFormatter.format(quantity ?? 0);
    if (!isUnitInPreferredSystem(unit, userPreferences.preferredWeightSystem as string)) {
      return (
        <Box
          sx={{
            marginBottom: 1,
          }}
        >
          {isEstimated && '~'} {formattedQuantity} {getUnitName(unit)}
          <ConvertedValue quantity={quantity} unit={unit} isEstimated={isEstimated} />
        </Box>
      );
    } else {
      return `${formattedQuantity} ${getUnitName(unit)}`;
    }
  };

  const getAbsoluteQuantity = () => {
    if (accession && accession.remainingQuantity) {
      if (accession.remainingQuantity.units === 'Seeds') {
        return `${numberFormatter.format(accession.remainingQuantity.quantity ?? 0)} ${strings.CT}`;
      } else {
        return showValueAndConversion(accession.remainingQuantity.quantity ?? 0, accession.remainingQuantity.units);
      }
    }
  };

  const getStylesForState = () => {
    switch (accession?.state) {
      case 'Awaiting Check-In':
        return {
          background: themeObj.palette.TwClrBasePink050,
          border: `1px solid ${themeObj.palette.TwClrBasePink200}`,
          color: themeObj.palette.TwClrBasePink500,
        };

      case 'Awaiting Processing':
        return {
          background: themeObj.palette.TwClrBaseRed050,
          border: `1px solid ${themeObj.palette.TwClrBaseRed200}`,
          color: themeObj.palette.TwClrTxtDanger,
        };
      case 'Processing':
        return {
          background: themeObj.palette.TwClrBaseOrange050,
          border: `1px solid ${themeObj.palette.TwClrBaseOrange200}`,
          color: themeObj.palette.TwClrBaseOrange500,
        };
      case 'Drying':
        return {
          background: themeObj.palette.TwClrBaseYellow050,
          border: `1px solid ${themeObj.palette.TwClrBaseOrange200}`,
          color: themeObj.palette.TwClrBaseYellow500,
        };
      case 'In Storage': {
        return {
          background: themeObj.palette.TwClrBaseGreen050,
          border: `1px solid ${themeObj.palette.TwClrBaseGreen200}`,
          color: themeObj.palette.TwClrTxtSuccess,
        };
      }
      default: {
        return {
          background: themeObj.palette.TwClrBgSecondary,
          border: `1px solid ${themeObj.palette.TwClrBaseGray200}`,
          color: themeObj.palette.TwClrTxtSecondary,
        };
      }
    }
  };

  const getEstimatedQuantity = () => {
    if (accession?.remainingQuantity?.units === 'Seeds') {
      if (accession.estimatedWeight?.grams) {
        return showValueAndConversion(accession.estimatedWeight.quantity ?? 0, accession.estimatedWeight.units, true);
      }
    } else {
      if (accession?.estimatedCount) {
        return `~${numberFormatter.format(accession?.estimatedCount ?? 0)} ${strings.CT}`;
      }
    }
    return '';
  };

  const renderWithdrawalButton = (fullSize?: boolean) => {
    if (accession?.remainingQuantity?.quantity) {
      return (
        <Button
          onClick={() => setOpenWithdrawModal(true)}
          label={strings.WITHDRAW}
          size='small'
          style={fullSize ? fullSizeButtonStyles : {}}
        />
      );
    }
    return null;
  };

  const renderActionMenuButton = () => {
    if (!canDelete) {
      return null;
    }

    return (
      <OptionsMenu
        size='small'
        onOptionItemClick={(item: DropdownItem) => {
          if (item.value === 'delete-accession') {
            setOpenDeleteAccession(true);
          }
        }}
        optionItems={[{ label: strings.DELETE, value: 'delete-accession', type: 'destructive' }]}
      />
    );
  };

  const overviewItemCount =
    (accession?.state ? 1 : 0) +
    (accession?.state === 'Awaiting Check-In' && accession?.bagNumbers !== undefined ? 1 : 0) +
    (accession?.facilityId !== undefined ? 1 : 0) +
    (accession?.state === 'Drying' ? 1 : 0) +
    4;

  const overviewGridSize = isMobile ? 100 : isTablet ? 50 : overviewItemCount <= 6 ? 33 : 25;
  const overviewGridFlexBasis = `calc(${overviewGridSize}% - ${
    Number.parseFloat(themeObj.spacing(3)) * (1 - overviewGridSize / 100)
  }px)`;

  const quantityEditable = isAllowed('EDIT_ACCESSION_QUANTITY', accessionAcl);
  const viabilityEditable = isAllowed('EDIT_ACCESSION_VIABILITY', accessionAcl);
  const stateEditable = isAllowed('EDIT_ACCESSION_STATE', accessionAcl);
  const isAwaitingCheckin = accession?.state === 'Awaiting Check-In';

  const tabs = useMemo(() => {
    if (!activeLocale) {
      return [];
    }

    return [
      {
        id: 'detail',
        label: strings.ACCESSION_DETAILS,
        children: (
          <Box
            sx={{
              backgroundColor: themeObj.palette.TwClrBg,
              borderRadius: isMobile ? '0 0 16px 16px' : '32px',
              padding: themeObj.spacing(3),
            }}
          >
            <DetailPanel />
          </Box>
        ),
      },
      {
        id: 'history',
        label: strings.HISTORY,
        children: (
          <Box
            sx={{
              backgroundColor: themeObj.palette.TwClrBg,
              borderRadius: isMobile ? '0 0 16px 16px' : '32px',
              padding: themeObj.spacing(3),
              '::after': hasPendingTests
                ? {
                    background: themeObj.palette.TwClrIcnDanger as string,
                    content: '""',
                    height: '10px',
                    width: '10px',
                    position: 'absolute',
                    right: themeObj.spacing(1),
                    top: themeObj.spacing(1),
                    borderRadius: '5px',
                  }
                : {},
            }}
          >
            <Accession2History />
          </Box>
        ),
      },
      {
        id: 'viabilityTesting',
        label: strings.VIABILITY_TESTS,
        children: (
          <Box
            sx={{
              backgroundColor: themeObj.palette.TwClrBg,
              borderRadius: isMobile ? '0 0 16px 16px' : '32px',
              padding: themeObj.spacing(3),
            }}
          >
            <ViabilityTestingPanel
              canAddTest={viabilityEditable}
              setNewViabilityTestOpened={setOpenNewViabilityTest}
              setViewViabilityTestModalOpened={setOpenViewViabilityTestModal}
              setSelectedTest={setSelectedTest}
            />
          </Box>
        ),
      },
    ];
  }, [activeLocale, themeObj, viabilityEditable, isMobile, hasPendingTests]);

  const { activeTab, onChangeTab, setActiveTab } = useStickyTabs({
    defaultTab: 'detail',
    tabs,
    viewIdentifier: 'accession',
  });

  useEffect(() => {
    const requestedTestId = query.get(VIABILITY_TEST_QUERY_PARAM);
    if (seededViabilityTestFromUrl.current || !requestedTestId || !accession) {
      return;
    }
    seededViabilityTestFromUrl.current = true;

    const test = accession.viabilityTests?.find((candidate) => candidate.id === Number(requestedTestId));
    query.delete(VIABILITY_TEST_QUERY_PARAM);

    if (test) {
      setSelectedTest(test);
      setOpenViewViabilityTestModal(true);
      query.set('tab', 'viabilityTesting');
    }

    navigate(getLocation(location.pathname, location, `?${query.toString()}`), { replace: true });
  }, [accession, location, navigate, query]);

  return (
    <Page
      crumbs={[{ name: findSpeciesById(Number(speciesId))?.scientificName ?? strings.ACCESSIONS, to: backTo }]}
      contentStyle={{ display: 'contents' }}
      leftComponentGridSize={0}
      rightComponentGridSize={0}
      title={
        <Box
          sx={{
            padding: isMobile ? themeObj.spacing(3, 0, 2, 0) : themeObj.spacing(3, 1, 0, 1),
          }}
        >
          <Typography
            color={themeObj.palette.TwClrTxt}
            sx={{
              fontSize: '14px',
            }}
          >
            {accession?.accessionNumber}
          </Typography>
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <Typography
              color={themeObj.palette.TwClrTxt}
              sx={{
                fontSize: '20px',
                fontStyle: 'italic',
                fontWeight: 600,
              }}
            >
              {findSpeciesById(accession?.speciesId)?.scientificName ?? accession?.speciesScientificName}
            </Typography>
            {!isMobile && userCanEdit && (
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                {accession && isAwaitingCheckin ? (
                  <Button onClick={() => void checkInAccession()} label={strings.CHECK_IN} size='small' />
                ) : (
                  renderWithdrawalButton()
                )}
                {renderActionMenuButton()}
              </Box>
            )}
          </Box>
          <Typography
            color={themeObj.palette.TwClrTxt}
            sx={{
              fontSize: '14px',
            }}
          >
            {findSpeciesById(accession?.speciesId)?.commonName ?? accession?.speciesCommonName}
          </Typography>
          {isMobile && userCanEdit && (
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                paddingRight: 2,
                marginTop: 2,
              }}
            >
              <Box
                sx={{
                  paddingLeft: 2,
                  width: '100%',
                }}
              >
                {accession && isAwaitingCheckin ? (
                  <Button
                    onClick={() => void checkInAccession()}
                    label={strings.CHECK_IN}
                    size='medium'
                    style={fullSizeButtonStyles}
                  />
                ) : (
                  renderWithdrawalButton(true)
                )}
              </Box>
              {renderActionMenuButton()}
            </Box>
          )}
        </Box>
      }
    >
      {accession && (
        <>
          {selectedTest && (
            <ViewViabilityTestModal
              open={openViewViabilityTestModal}
              isEditable={userCanEdit}
              viabilityTest={selectedTest}
              onClose={() => {
                setOpenViewViabilityTestModal(false);
                setSelectedTest(undefined);
              }}
              onEdit={() => setOpenNewViabilityTest(true)}
            />
          )}

          {user && (
            <NewViabilityTestModal
              open={openNewViabilityTest}
              onClose={() => {
                setOpenNewViabilityTest(false);
                setSelectedTest(undefined);
              }}
              user={user}
              viabilityTest={selectedTest}
            />
          )}

          {openEditLocationModal && (
            <EditLocationModal open={openEditLocationModal} onClose={() => setOpenEditLocationModal(false)} />
          )}
          {openEditStateModal && (
            <EditStateModal open={openEditStateModal} onClose={() => setOpenEditStateModal(false)} />
          )}
          {openEndDryingReminderModal && (
            <EndDryingReminderModal
              open={openEndDryingReminderModal}
              onClose={() => setOpenEndDryingReminderModal(false)}
            />
          )}
          {openDeleteAccession && (
            <DeleteAccessionModal
              open={openDeleteAccession}
              onClose={() => setOpenDeleteAccession(false)}
              returnTo={backTo}
            />
          )}
          {user && openWithdrawModal && accession && (
            <WithdrawSeedsModal
              open={openWithdrawModal}
              onClose={() => setOpenWithdrawModal(false)}
              accessionIds={[accession.id]}
              user={user}
              onWithdrawn={() => void refetchAccession()}
            />
          )}
          <QuantityModal
            open={openQuantityModal}
            onClose={() => setOpenQuantityModal(false)}
            title={accession?.remainingQuantity?.quantity !== undefined ? strings.EDIT_QUANTITY : strings.ADD_QUANTITY}
          />
          {openViabilityModal && (
            <ViabilityModal
              open={openViabilityModal}
              onClose={() => setOpenViabilityModal(false)}
              setNewViabilityTestOpened={setOpenNewViabilityTest}
              changeTab={setActiveTab}
              title={accession?.viabilityPercent?.toString() ? strings.EDIT_VIABILITY : strings.ADD_VIABILITY}
            />
          )}
        </>
      )}
      <Grid
        container
        spacing={themeObj.spacing(3)}
        sx={{
          marginBottom: themeObj.spacing(3),
          alignItems: 'stretch',
        }}
      >
        {accession?.timeInState && (
          <Grid
            size={12}
            sx={{
              minWidth: 0,
            }}
          >
            <AccessionTimeInStatus timeInState={accession.timeInState} />
          </Grid>
        )}

        {accession?.state && (
          <Grid
            sx={{
              flexBasis: overviewGridFlexBasis,
              flexGrow: 1,
            }}
          >
            <OverviewItemCard
              isEditable={stateEditable}
              handleEdit={() => setOpenEditStateModal(true)}
              title={strings.STATUS}
              contents={
                <Typography
                  sx={{
                    paddingLeft: 1,
                    ...getStylesForState(),
                    padding: themeObj.spacing(0.5, 1),
                    borderRadius: '8px',
                    fontSize: '14px',
                    marginTop: isMobile ? -0.5 : 0,
                  }}
                >
                  {stateName(accession.state)}
                </Typography>
              }
            />
          </Grid>
        )}

        {accession?.facilityId !== undefined && (
          <Grid
            sx={{
              flexBasis: overviewGridFlexBasis,
              flexGrow: 1,
            }}
          >
            <OverviewItemCard
              isEditable={userCanEdit}
              handleEdit={() => setOpenEditLocationModal(true)}
              title={strings.LOCATION}
              contents={
                <Box>
                  {selectedOrganization ? getSeedBank(selectedOrganization, accession.facilityId)?.name : undefined}
                  {accession.subLocation ? ` / ${accession.subLocation}` : ''}
                </Box>
              }
            />
          </Grid>
        )}

        {accession?.state === 'Drying' && (
          <Grid
            sx={{
              flexBasis: overviewGridFlexBasis,
              flexGrow: 1,
            }}
          >
            <OverviewItemCard
              isEditable={userCanEdit}
              handleEdit={() => setOpenEndDryingReminderModal(true)}
              title={strings.END_DRYING_REMINDER}
              contents={
                <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                  <Box>{accession?.dryingEndDate || strings.END_DRYING_REMINDER_OFF}</Box>
                  <Box>{dryingRelativeDate ? ` (${dryingRelativeDate})` : null}</Box>
                </Box>
              }
            />
          </Grid>
        )}

        {accession && (
          <Grid
            sx={{
              flexBasis: overviewGridFlexBasis,
              flexGrow: 1,
            }}
          >
            <ProjectOverviewItemCard<Accession>
              entity={accession}
              reloadData={reloadData}
              projectAssignPayloadCreator={() => ({ accessionIds: [accession.id] })}
              onUnAssign={() => void onProjectUnAssign()}
            />
          </Grid>
        )}

        {isAwaitingCheckin && accession?.bagNumbers !== undefined && (
          <Grid
            sx={{
              flexBasis: overviewGridFlexBasis,
              flexGrow: 1,
            }}
          >
            <OverviewItemCard isEditable={false} title={strings.BAG_ID} contents={accession.bagNumbers.join(', ')} />
          </Grid>
        )}

        <Grid
          sx={{
            flexBasis: overviewGridFlexBasis,
            flexGrow: 1,
          }}
        >
          <OverviewItemCard
            isEditable={quantityEditable}
            handleEdit={() => setOpenQuantityModal(true)}
            hideEditIcon={accession?.remainingQuantity?.quantity === undefined && !isMobile}
            title={strings.QUANTITY}
            titleInfoTooltip={!quantityEditable && strings.EDIT_QUANTITY_DISABLED}
            contents={
              accession?.remainingQuantity?.quantity !== undefined ? (
                <Box
                  sx={{
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  <Box>{getAbsoluteQuantity()}</Box>
                  <Box>{getEstimatedQuantity()}</Box>
                </Box>
              ) : quantityEditable ? (
                <LinkMUI sx={{ ...linkStyle, fontSize: '14px' }} onClick={() => setOpenQuantityModal(true)}>
                  <Box
                    component='span'
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    <Icon name='iconAdd' style={addIconEnableStyles} />
                    &nbsp;{strings.ADD}
                  </Box>
                </LinkMUI>
              ) : (
                <Typography color={themeObj.palette.TwClrTxtTertiary} sx={{ pointerEvents: 'none', fontSize: '14px' }}>
                  <Box
                    component='span'
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    <Icon name='iconAdd' style={addIconDisabledStyles} />
                    &nbsp;{strings.ADD}
                  </Box>
                </Typography>
              )
            }
          />
        </Grid>

        <Grid
          sx={{
            flexBasis: overviewGridFlexBasis,
            flexGrow: 1,
          }}
        >
          <OverviewItemCard isEditable={false} title={strings.AGE} contents={age} />
        </Grid>

        <Grid
          sx={{
            flexBasis: overviewGridFlexBasis,
            flexGrow: 1,
          }}
        >
          <OverviewItemCard
            isEditable={viabilityEditable}
            handleEdit={() => setOpenViabilityModal(true)}
            hideEditIcon={!accession?.viabilityPercent?.toString()}
            title={strings.VIABILITY}
            contents={
              accession?.viabilityPercent?.toString() ? (
                `${accession?.viabilityPercent}%`
              ) : viabilityEditable ? (
                <LinkMUI sx={{ ...linkStyle, fontSize: '14px' }} onClick={() => setOpenViabilityModal(true)}>
                  <Box
                    component='span'
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    <Icon name='iconAdd' style={addIconEnableStyles} />
                    &nbsp;{strings.ADD}
                  </Box>
                </LinkMUI>
              ) : (
                <Typography color={themeObj.palette.TwClrTxtTertiary} sx={{ pointerEvents: 'none', fontSize: '14px' }}>
                  <Box
                    component='span'
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    <Icon name='iconAdd' style={addIconDisabledStyles} />
                    &nbsp;{strings.ADD}
                  </Box>
                </Typography>
              )
            }
          />
        </Grid>
      </Grid>

      <Box
        sx={{
          '.MuiTab-root:last-child::after': hasPendingTests
            ? {
                background: themeObj.palette.TwClrIcnDanger as string,
                content: '""',
                height: '10px',
                width: '10px',
                position: 'absolute',
                right: themeObj.spacing(1),
                top: themeObj.spacing(1),
                borderRadius: '5px',
              }
            : {},
        }}
      >
        <Tabs activeTab={activeTab} onChangeTab={onChangeTab} tabs={tabs} />
      </Box>
    </Page>
  );
}
