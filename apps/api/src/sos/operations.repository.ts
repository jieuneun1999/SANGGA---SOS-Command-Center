import { Inject, Injectable } from '@nestjs/common';

import {
  ORACLE_DRIVER,
  type OracleDriver,
} from '../oracle-feasibility.service.js';
import { withOracleConnection } from './oracle.repository.js';
import type { OperationsRepository } from './sos.types.js';

type OracleRow = Record<string, unknown>;

export const SOS_INBOX_SQL = `
SELECT SOS_REPORT_ID,
       SOS_REFERENCE,
       CLIENT_REPORT_ID,
       EMERGENCY_TYPE,
       PEOPLE_COUNT,
       DBMS_LOB.SUBSTR(DESCRIPTION, 4000, 1) AS DESCRIPTION,
       STATUS_CODE,
       REPORTED_AT,
       RECEIVED_AT,
       GPS_ACCURACY_METERS,
       CONNECTIVITY_CODE,
       TRANSPORT_CODE,
       LATITUDE,
       LONGITUDE,
       BARANGAY_ID,
       BARANGAY_DISPLAY_NAME,
       DISTRICT_NO,
       DEVICE_ID
  FROM RESQCITY_APP.V_SOS_INBOX
 ORDER BY RECEIVED_AT DESC NULLS LAST, SOS_REPORT_ID DESC`;

export const RESPONDER_OVERLAYS_SQL = `
SELECT DISTINCT a.VEHICLE_ID,
       a.VEHICLE_CODE,
       a.VEHICLE_TYPE,
       a.VEHICLE_STATUS_CODE,
       v.CURRENT_LATITUDE,
       v.CURRENT_LONGITUDE,
       a.TEAM_ID,
       a.TEAM_CODE,
       a.TEAM_NAME,
       a.TEAM_STATUS_CODE,
       COALESCE(v.CURRENT_LATITUDE, t.BASE_LATITUDE) AS LATITUDE,
       COALESCE(v.CURRENT_LONGITUDE, t.BASE_LONGITUDE) AS LONGITUDE,
       COALESCE(a.VEHICLE_STATUS_CODE, a.TEAM_STATUS_CODE) AS STATUS_CODE
  FROM RESQCITY_APP.V_AVAILABLE_RESPONSE_ASSETS a
  JOIN RESQCITY_APP.VEHICLES v
    ON v.VEHICLE_ID = a.VEHICLE_ID
  JOIN RESQCITY_APP.RESPONDER_TEAMS t
    ON t.TEAM_ID = a.TEAM_ID
 ORDER BY a.VEHICLE_ID`;

export const EVACUATION_CENTERS_SQL = `
SELECT EVACUATION_CENTER_ID,
       CENTER_CODE,
       CENTER_NAME,
       STATUS_CODE,
       STATUS_LABEL,
       CAPACITY,
       OCCUPIED_CAPACITY,
       AVAILABLE_CAPACITY,
       LATITUDE,
       LONGITUDE,
       LOCATION,
       ADDRESS_TEXT,
       CONTACT_NUMBER,
       BARANGAY_ID,
       BARANGAY_DISPLAY_NAME,
       DISTRICT_NO,
       PUBLIC_SITE_ID,
       OPERATIONAL_VALUES_SYNTHETIC
  FROM RESQCITY_APP.V_EVACUATION_CAPACITY
 ORDER BY EVACUATION_CENTER_ID`;

export const HOSPITALS_SQL = `
SELECT HOSPITAL_ID,
       HOSPITAL_CODE,
       HOSPITAL_NAME,
       OWNERSHIP_CODE,
       ADDRESS_TEXT,
       BARANGAY_ID,
       BARANGAY_DISPLAY_NAME,
       DISTRICT_NO,
       LATITUDE,
       LONGITUDE,
       LOCATION,
       CONTACT_TEXT,
       IS_ACTIVE
  FROM RESQCITY_APP.V_HOSPITAL_DIRECTORY
 ORDER BY HOSPITAL_ID`;

@Injectable()
export class OracleOperationsRepository implements OperationsRepository {
  constructor(@Inject(ORACLE_DRIVER) private readonly driver: OracleDriver) {}

  listSosInbox(): Promise<ReadonlyArray<OracleRow>> {
    return this.query(SOS_INBOX_SQL);
  }

  listResponderOverlays(): Promise<ReadonlyArray<OracleRow>> {
    return this.query(RESPONDER_OVERLAYS_SQL);
  }

  listEvacuationCenters(): Promise<ReadonlyArray<OracleRow>> {
    return this.query(EVACUATION_CENTERS_SQL);
  }

  listHospitals(): Promise<ReadonlyArray<OracleRow>> {
    return this.query(HOSPITALS_SQL);
  }

  private query(sql: string): Promise<ReadonlyArray<OracleRow>> {
    return withOracleConnection(this.driver, async (connection) => {
      const result = await connection.execute<OracleRow>(
        sql,
        {},
        { outFormat: this.driver.OUT_FORMAT_OBJECT },
      );
      return result.rows ?? [];
    });
  }
}
