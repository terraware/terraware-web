import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { MapRef } from 'react-map-gl/mapbox';

import { Box, SxProps, Theme, Typography, useTheme } from '@mui/material';
import { Swiper as SwiperType } from 'swiper';
import 'swiper/css';
import 'swiper/css/navigation';
import 'swiper/css/pagination';
import { Mousewheel, Navigation, Pagination } from 'swiper/modules';
import { Swiper, SwiperSlide } from 'swiper/react';

import { API_PATHS } from 'src/constants';
import useFunderPortal from 'src/hooks/useFunderPortal';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { useLocalization } from 'src/providers';
import { AcceleratorReportPayload, useListAcceleratorReportsQuery } from 'src/queries/generated/acceleratorReports';
import { PublishedReportPayload, useListPublishedReportsQuery } from 'src/queries/generated/publishedReports';
import { AcceleratorReport } from 'src/types/AcceleratorReport';
import { ActivityMediaFile, activityTypeLabel } from 'src/types/Activity';
import { useNumberFormatter } from 'src/utils/useNumberFormatter';
import useQuery from 'src/utils/useQuery';
import useStateLocation, { getLocation } from 'src/utils/useStateLocation';

import { MapPoint } from '../NewMap/types';
import useMapDrawer from '../NewMap/useMapDrawer';
import useMapUtils from '../NewMap/useMapUtils';
import { getBoundingBoxFromPoints } from '../NewMap/utils';
import ActivityDetailView from './ActivityDetailView';
import MapSplitView from './MapSplitView';
import { TypedActivity } from './types';

const carouselContainerStyles = {
  display: 'flex',
  flexDirection: 'column',
  height: '100%',
  width: '100%',
  '& .swiper-pagination-bullet': {
    height: '12px',
    width: '12px',
  },
  '& .swiper-pagination-bullet.swiper-pagination-bullet-active': {
    backgroundColor: '#000',
  },
  '& .swiper-slide img': {
    display: 'block',
    height: '100%',
    objectFit: 'cover',
    width: '100%',
  },
};

const carouselSlideContentStyles =
  (coverPhotoURL: string | undefined): SxProps<Theme> =>
  () => ({
    alignItems: 'flex-end',
    background: coverPhotoURL
      ? `url(${coverPhotoURL}) center / cover no-repeat, url(/assets/logo-terraformation.svg) center / 33% no-repeat, linear-gradient(180deg, #2C8658 0%, #123624 100%)`
      : 'url(/assets/logo-terraformation.svg) center / 33% no-repeat, linear-gradient(180deg, #2C8658 0%, #123624 100%)',
    borderRadius: '8px',
    bottom: 0,
    color: '#fff',
    display: 'flex',
    fontSize: '24px',
    justifyContent: 'center',
    left: 0,
    padding: '24px',
    position: 'absolute',
    right: '32px',
    top: 0,
  });

const carouselSlideCardStyles = {
  backgroundColor: 'rgba(255, 255, 255, 0.9)',
  borderRadius: '8px',
  color: '#000',
  cursor: 'pointer',
  display: 'flex',
  flexDirection: 'column',
  padding: '16px',
  width: '100%',
};

const carouselSlideCardMetadataStyles: SxProps<Theme> = (theme: Theme) => ({
  borderBottom: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
  display: 'flex',
  flexDirection: 'column',
  marginBottom: '16px',
  padding: '8px 0',
});

const HEIGHT_OFFSET_PX = 204;

const HEIGHT_OFFSET_FUNDER_PX = 256;

const HEIGHT_OFFSET_MOBILE_PX = 240;

const BOTTOM_GAP_PX = 32;

const getReportIndicators = (strings: any, numberFormatter: ReturnType<typeof useNumberFormatter>) => [
  {
    indicator: 'Hectares Planted',
    formatter: (value: number) => strings.formatString(strings.X_HA, numberFormatter.format(value, { decimals: 1 })),
  },
  { indicator: 'Species Planted', formatter: (value: number) => value },
  { indicator: 'Trees Planted', formatter: (value: number) => value },
];

type ActivityHighlightsViewProps = {
  activities: TypedActivity[];
  fitToWindow?: boolean;
  projectId: number;
  selectedQuarter?: string;
};

type ActivityHighlightSlide = {
  activity?: TypedActivity;
  coverPhoto?: ActivityMediaFile;
  coverPhotoURL?: string;
  description?: string;
  report?: AcceleratorReportPayload | PublishedReportPayload;
  title: string;
};

const ActivityHighlightsView = ({
  activities,
  fitToWindow,
  projectId,
  selectedQuarter,
}: ActivityHighlightsViewProps) => {
  const { activeLocale, strings } = useLocalization();
  const numberFormatter = useNumberFormatter();
  const reportIndicators = useMemo(() => getReportIndicators(strings, numberFormatter), [numberFormatter, strings]);
  const theme = useTheme();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapDrawerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapRef | null>(null);
  const query = useQuery();
  const location = useStateLocation();
  const navigate = useSyncNavigate();
  const { scrollToTop } = useMapDrawer(mapDrawerRef);
  const { fitBounds, getCurrentViewState, jumpTo } = useMapUtils(mapRef);

  const { isFunderRoute } = useFunderPortal();

  const [measuredOffsetPx, setMeasuredOffsetPx] = useState<number>();

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!fitToWindow || !container) {
      return;
    }

    const measure = () => {
      const top = container.getBoundingClientRect().top + window.scrollY;
      setMeasuredOffsetPx(top > 0 ? top + BOTTOM_GAP_PX : undefined);
    };

    measure();
    window.addEventListener('resize', measure);
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
    observer?.observe(document.body);

    return () => {
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
  }, [fitToWindow]);

  const heightOffsetPx = measuredOffsetPx ?? (isFunderRoute ? HEIGHT_OFFSET_FUNDER_PX : HEIGHT_OFFSET_PX);

  const listReportsResponse = useListAcceleratorReportsQuery({ projectId }, { skip: isFunderRoute });
  const listPublishedReportsResponse = useListPublishedReportsQuery(projectId, { skip: !isFunderRoute });
  const acceleratorReports = useMemo(
    () => listReportsResponse.data?.reports ?? [],
    [listReportsResponse.data?.reports]
  );
  const publishedReports = useMemo(
    () => listPublishedReportsResponse.data?.reports ?? [],
    [listPublishedReportsResponse.data?.reports]
  );

  const selectedQuarterReport = useMemo(() => {
    const reports = isFunderRoute ? publishedReports : acceleratorReports;

    if (!reports || reports.length === 0 || !selectedQuarter) {
      return undefined;
    }

    // filter by selectedQuarter
    const quarterReports = reports.filter((report) => {
      if (!isFunderRoute) {
        if (
          (report as AcceleratorReport).status !== 'Submitted' &&
          (report as AcceleratorReport).status !== 'Approved'
        ) {
          return false;
        }
      }
      const year = report.endDate.split('-')[0];
      const reportQuarterYear = `${report.quarter} ${year}`;
      return reportQuarterYear === selectedQuarter;
    });

    if (quarterReports.length === 0) {
      return undefined;
    }

    const sorted = [...quarterReports].sort((a, b) => b.endDate.localeCompare(a.endDate, activeLocale || undefined));
    return sorted[0];
  }, [acceleratorReports, isFunderRoute, publishedReports, selectedQuarter, activeLocale]);

  const [focusedActivityId, setFocusedActivityId] = useState<number | undefined>(undefined);
  const [focusedFileId, setFocusedFileId] = useState<number | undefined>(undefined);
  const [hoveredFileId, setHoveredFileId] = useState<number | undefined>(undefined);
  const [swiper, setSwiper] = useState<SwiperType | null>(null);

  const highlightActivityId = useMemo(() => {
    const activityIdParam = query.get('highlightActivityId');
    return activityIdParam ? Number(activityIdParam) : undefined;
  }, [query]);

  const shownActivity = useMemo(
    () => activities.find((activity) => activity.payload.id === highlightActivityId),
    [activities, highlightActivityId]
  );

  useEffect(() => {
    if (!highlightActivityId) {
      // exiting activity detail view, clear focused & hovered states
      setFocusedFileId(undefined);
      setHoveredFileId(undefined);
    }
  }, [highlightActivityId]);

  useEffect(() => {
    if (shownActivity) {
      const points = shownActivity.payload.media
        .map((_media): MapPoint | undefined => {
          if (!_media.isHiddenOnMap && _media.geolocation) {
            return {
              lat: _media.geolocation.coordinates[1],
              lng: _media.geolocation.coordinates[0],
            };
          }
        })
        .filter((point): point is MapPoint => point !== undefined);

      if (points.length > 0) {
        const bbox = getBoundingBoxFromPoints(points);
        fitBounds(bbox);
      }
    }
  }, [fitBounds, shownActivity]);

  const onClickSlide = useCallback(
    (activityId: number) => () => {
      query.set('highlightActivityId', activityId.toString());
      navigate(getLocation(location.pathname, location, query.toString()));
      scrollToTop();
    },
    [location, navigate, query, scrollToTop]
  );

  const setHoverFileCallback = useCallback(
    (fileId: number, hover: boolean) => () => {
      setHoveredFileId(hover ? fileId : undefined);
    },
    []
  );

  const onClickMediaItem = useCallback(
    (fileId: number) => () => {
      if (shownActivity) {
        if (focusedFileId === fileId) {
          setFocusedFileId(undefined);
          return;
        }
        setFocusedFileId(fileId);
      }
    },
    [shownActivity, focusedFileId]
  );

  const slides = useMemo(() => {
    const _slides: ActivityHighlightSlide[] = [];

    if (selectedQuarterReport) {
      const reportIdValue = isFunderRoute
        ? (selectedQuarterReport as PublishedReportPayload).reportId
        : (selectedQuarterReport as AcceleratorReport).id;
      const photoEndpointUrl = isFunderRoute ? API_PATHS.FUNDER_REPORT_PHOTO : API_PATHS.ACCELERATOR_REPORT_PHOTO;
      const firstSlide: ActivityHighlightSlide = {
        coverPhotoURL: selectedQuarterReport.photos.length
          ? photoEndpointUrl
              .replace('{projectId}', projectId?.toString())
              .replace('{reportId}', reportIdValue.toString())
              .replace('{fileId}', selectedQuarterReport.photos[0].fileId.toString())
          : undefined,
        description: selectedQuarterReport.highlights,
        report: selectedQuarterReport,
        title: `${selectedQuarterReport.quarter} ${selectedQuarterReport.endDate.split('-')[0]}`,
      };
      _slides.push(firstSlide);
    }

    for (const activity of activities) {
      const title = activityTypeLabel(activity.payload.type, strings);
      const description = activity.payload.description;
      const baseUrl = activity.type === 'funder' ? API_PATHS.FUNDER_ACTIVITY_MEDIA_FILE : API_PATHS.ACTIVITY_MEDIA_FILE;
      const coverPhoto = activity.payload.media.find((file) => file.isCoverPhoto && !file.isHiddenOnMap);
      const coverPhotoURL = coverPhoto
        ? `${baseUrl
            .replace('{activityId}', activity.payload.id.toString())
            .replace('{fileId}', coverPhoto.fileId.toString())}`
        : undefined;

      _slides.push({ activity, coverPhoto, coverPhotoURL, description, title });
    }

    return _slides;
  }, [activities, isFunderRoute, projectId, selectedQuarterReport, strings]);

  const activitiesVisibleOnMap = useMemo(
    () =>
      activities.map((activity) => {
        const filteredMedia = activity.payload.media.filter((item) => item.isCoverPhoto && !item.isHiddenOnMap);
        return {
          ...activity,
          payload: {
            ...activity.payload,
            media: filteredMedia,
          },
        } as TypedActivity;
      }),
    [activities]
  );

  const onSlideChange = useCallback(
    (_swiper: SwiperType) => {
      if (selectedQuarterReport && _swiper.realIndex === 0) {
        setFocusedActivityId(undefined);
        setFocusedFileId(undefined);

        // zoom the map to show all activities
        const allPoints = activitiesVisibleOnMap.flatMap((activity) =>
          activity.payload.media
            .map((_media): MapPoint | undefined => {
              if (!_media.isHiddenOnMap && _media.geolocation) {
                return {
                  lat: _media.geolocation.coordinates[1],
                  lng: _media.geolocation.coordinates[0],
                };
              }
            })
            .filter((point): point is MapPoint => point !== undefined)
        );

        if (allPoints.length > 0) {
          const bbox = getBoundingBoxFromPoints(allPoints);
          fitBounds(bbox);
        }
      } else {
        const currentSlide = slides[_swiper.realIndex];
        if (currentSlide?.activity) {
          setFocusedActivityId(currentSlide.activity.payload.id);
          setFocusedFileId(undefined);
        }

        const media = currentSlide?.coverPhoto;
        const viewState = getCurrentViewState();
        if (media && media.geolocation && viewState) {
          jumpTo({
            latitude: media.geolocation.coordinates[1],
            longitude: media.geolocation.coordinates[0],
            zoom: viewState.zoom,
          });
        }
      }
    },
    [activitiesVisibleOnMap, fitBounds, getCurrentViewState, jumpTo, selectedQuarterReport, slides]
  );

  const activityMarkerHighlighted = useCallback(
    (activityId: number, fileId: number) => {
      if (highlightActivityId) {
        // one activity is selected
        return fileId === focusedFileId || fileId === hoveredFileId;
      } else {
        return activityId === focusedActivityId;
      }
    },
    [focusedActivityId, focusedFileId, hoveredFileId, highlightActivityId]
  );

  const onActivityMarkerClick = useCallback(
    (activityId: number, fileId: number) => {
      const targetSlideIndex = slides.findIndex((slide) => slide.activity?.payload.id === activityId);
      if (swiper && targetSlideIndex !== -1 && slides[targetSlideIndex]) {
        // use slideToLoop for loop mode
        swiper.slideToLoop(targetSlideIndex);
        setFocusedActivityId(activityId);
        setFocusedFileId(fileId);
      }
    },
    [slides, swiper]
  );

  return (
    <Box
      ref={containerRef}
      sx={{
        '& .map-drawer': {
          ...(isFunderRoute && { background: 'none' }),
        },
        '& .map-drawer--body': {
          paddingBottom: 0,
          paddingTop: 0,
          ...(isFunderRoute && { paddingRight: 0, background: 'none' }),
        },
      }}
    >
      <MapSplitView
        activities={highlightActivityId && shownActivity ? [shownActivity] : activitiesVisibleOnMap}
        activityMarkerHighlighted={activityMarkerHighlighted}
        drawerRef={mapDrawerRef}
        heightOffsetPx={heightOffsetPx}
        mapRef={mapRef}
        onActivityMarkerClick={onActivityMarkerClick}
        projectId={projectId}
      >
        {highlightActivityId && shownActivity ? (
          <ActivityDetailView
            activity={shownActivity}
            focusedFileId={focusedFileId}
            hoveredFileId={hoveredFileId}
            onClickMediaItem={onClickMediaItem}
            projectId={projectId}
            setHoverFileCallback={setHoverFileCallback}
          />
        ) : (
          <Box
            sx={[
              carouselContainerStyles,
              {
                maxHeight: highlightActivityId
                  ? undefined
                  : {
                      xs: `calc(100vh - ${HEIGHT_OFFSET_MOBILE_PX}px)`,
                      md: `calc(100vh - ${heightOffsetPx}px)`,
                    },
              },
            ]}
          >
            <Swiper
              direction='vertical'
              key={activities.map((a) => a.payload.id).join('-')}
              loop
              modules={[Mousewheel, Navigation, Pagination]}
              mousewheel={{
                forceToAxis: true,
                releaseOnEdges: true,
                thresholdDelta: 10,
                thresholdTime: 500,
              }}
              onSlideChange={onSlideChange}
              onSwiper={setSwiper}
              pagination={{ clickable: true }}
              slidesPerView={1}
              spaceBetween={30}
              style={{ height: '100%', width: '100%' }}
            >
              {slides.map((slide, index) => (
                <SwiperSlide key={index} style={{ position: 'relative' }}>
                  <Box sx={carouselSlideContentStyles(slide.coverPhotoURL)}>
                    <Box
                      sx={carouselSlideCardStyles}
                      onClick={slide.activity ? onClickSlide(slide.activity.payload.id) : undefined}
                    >
                      <Box sx={carouselSlideCardMetadataStyles(theme)}>
                        {slide.activity?.payload?.date && <Typography>{slide.activity.payload.date}</Typography>}
                        <Box
                          sx={{
                            display: 'flex',

                            alignItems: {
                              xs: 'flex-start',
                              sm: 'center',
                            },

                            flexDirection: {
                              xs: 'column',
                              sm: 'row',
                            },
                          }}
                        >
                          {slide.report && (
                            <Typography
                              sx={{
                                fontSize: '24px',
                                fontWeight: 600,
                                lineHeight: '32px',
                                marginRight: '10px',

                                marginBottom: {
                                  xs: '8px',
                                  sm: 0,
                                },
                              }}
                            >
                              {strings.QUARTERLY_HIGHLIGHTS}
                            </Typography>
                          )}
                          <Typography
                            color={theme.palette.TwClrTxtBrand}
                            sx={{
                              fontSize: '24px',
                              fontWeight: 600,
                              lineHeight: '32px',
                            }}
                          >
                            {slide.title}
                          </Typography>
                        </Box>
                      </Box>

                      {slide.report && (
                        <Box
                          sx={{
                            display: 'flex',
                            flexDirection: {
                              xs: 'column',
                              sm: 'row',
                            },
                            gap: 2,
                            flexWrap: 'wrap',
                          }}
                        >
                          {reportIndicators.map(({ indicator, formatter }) => {
                            const selIndicator = slide.report?.autoCalculatedIndicators?.find((ind) =>
                              isFunderRoute
                                ? (ind as PublishedReportPayload['autoCalculatedIndicators'][0]).name === indicator
                                : (ind as AcceleratorReportPayload['autoCalculatedIndicators'][0]).indicator ===
                                  indicator
                            );
                            const value = isFunderRoute
                              ? (selIndicator as PublishedReportPayload['autoCalculatedIndicators'][0])?.value || 0
                              : (selIndicator as AcceleratorReportPayload['autoCalculatedIndicators'][0])
                                  ?.overrideValue ||
                                (selIndicator as AcceleratorReportPayload['autoCalculatedIndicators'][0])
                                  ?.systemValue ||
                                0;

                            return (
                              <Box key={indicator}>
                                <Typography
                                  sx={{
                                    fontWeight: 600,
                                  }}
                                >
                                  {indicator}
                                </Typography>
                                <Typography
                                  sx={{
                                    fontSize: '24px',
                                    fontWeight: 600,
                                  }}
                                >
                                  {formatter(value)}
                                </Typography>
                              </Box>
                            );
                          })}
                        </Box>
                      )}

                      {slide.description && <Typography>{slide.description}</Typography>}
                    </Box>
                  </Box>
                </SwiperSlide>
              ))}
            </Swiper>
          </Box>
        )}
      </MapSplitView>
    </Box>
  );
};

export default ActivityHighlightsView;
