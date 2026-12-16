// Photos used on the pages, by the IDs in docs/image-inventory.csv. Resized at build time.
import cert01 from '../../images/06-certifications/CERT-01_nabcep-pv-system-inspector-badge.png';
import cert02 from '../../images/06-certifications/CERT-02_nabcep-pv-associate-badge.jpg';
import gal01 from '../../images/05-services-project-gallery/GAL-01_project-gallery.jpg';
import gal04 from '../../images/05-services-project-gallery/GAL-04_project-gallery.jpg';
import gal05 from '../../images/05-services-project-gallery/GAL-05_project-gallery.jpeg';
import gal06 from '../../images/05-services-project-gallery/GAL-06_project-gallery.jpeg';
import gal07 from '../../images/05-services-project-gallery/GAL-07_project-gallery.jpg';
import gal09 from '../../images/05-services-project-gallery/GAL-09_project-gallery.jpg';
import gal10 from '../../images/05-services-project-gallery/GAL-10_project-gallery.jpg';
import gal12 from '../../images/05-services-project-gallery/GAL-12_project-gallery.jpg';
import home02 from '../../images/02-home/HOME-02_studer-training-kapok-2018.jpg';
import home04 from '../../images/02-home/HOME-04_8kw-offgrid-matura-guest-house.jpg';
import home05 from '../../images/02-home/HOME-05_8kw-inverter-20kwh-lithium-matura.jpg';
import home06 from '../../images/02-home/HOME-06_12kw-solark-whole-home-backup-valencia.jpg';
import home07 from '../../images/02-home/HOME-07_25kw-solar-array-cumuto.jpeg';
import home08 from '../../images/02-home/HOME-08_25kw-solark-offgrid-residence-cumuto.jpeg';
import home09 from '../../images/02-home/HOME-09_3kw-townhouse-backup-innocent-manor-chaguanas.png';
import home10 from '../../images/02-home/HOME-10_75kw-solar-farm-st-georges-grenada.jpg';
import prod02 from '../../images/03-products/PROD-02_inverter-studer-xtm.png';
import prod03 from '../../images/03-products/PROD-03_inverter-huawei-sun2000.jpg';
import prod04 from '../../images/03-products/PROD-04_inverter-goodwe.png';
import prod05 from '../../images/03-products/PROD-05_inverter-deye-8kw-hybrid.jpg';
import prod06 from '../../images/03-products/PROD-06_battery-huawei-luna2000.png';
import prod07 from '../../images/03-products/PROD-07_battery-goodwe.webp';
import prod08 from '../../images/03-products/PROD-08_battery-deye.webp';
import prod09 from '../../images/03-products/PROD-09_battery-pytes.webp';
import prod10 from '../../images/03-products/PROD-10_elcics-solar-water-heater.jpg';
import prod11 from '../../images/03-products/PROD-11_ev-charger-goodwe-hca.webp';
import serv02 from '../../images/04-services/SERV-02_card-residential-solar-systems.jpg';
import serv03 from '../../images/04-services/SERV-03_card-solar-water-heaters.jpg';
import serv04 from '../../images/04-services/SERV-04_solar-farm-installation.jpg';
import serv05 from '../../images/04-services/SERV-05_rooftop-solar-installation-in-progress.jpg';

export const photos = {
  'CERT-01': cert01,
  'CERT-02': cert02,
  'GAL-01': gal01,
  'GAL-04': gal04,
  'GAL-05': gal05,
  'GAL-06': gal06,
  'GAL-07': gal07,
  'GAL-09': gal09,
  'GAL-10': gal10,
  'GAL-12': gal12,
  'HOME-02': home02,
  'HOME-04': home04,
  'HOME-05': home05,
  'HOME-06': home06,
  'HOME-07': home07,
  'HOME-08': home08,
  'HOME-09': home09,
  'HOME-10': home10,
  'PROD-02': prod02,
  'PROD-03': prod03,
  'PROD-04': prod04,
  'PROD-05': prod05,
  'PROD-06': prod06,
  'PROD-07': prod07,
  'PROD-08': prod08,
  'PROD-09': prod09,
  'PROD-10': prod10,
  'PROD-11': prod11,
  'SERV-02': serv02,
  'SERV-03': serv03,
  'SERV-04': serv04,
  'SERV-05': serv05,
};
export type PhotoId = keyof typeof photos;
