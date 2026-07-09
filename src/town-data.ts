import rawCvData from './cv-data.json';
import type { CVData } from './cv-types';

const cvData = rawCvData as CVData;

export const heroCopy = cvData.heroCopy;
export const locations = cvData.locations;
export const companies = cvData.companies;
export const legend = cvData.legend;

export default cvData;
