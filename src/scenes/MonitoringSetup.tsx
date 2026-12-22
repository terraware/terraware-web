import Page from 'src/components/Page';
import { useLocalization } from 'src/providers';

const MonitoringSetup = () => {
  const { strings } = useLocalization();

  return <Page title={strings.MONITORING_SETUP} />;
};

export default MonitoringSetup;
