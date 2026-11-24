import { sql } from 'drizzle-orm';
import { customType } from 'drizzle-orm/pg-core';

export type LatLng = { lat: number; lng: number };

// postgis geography point (WGS84), distances on it come out in metres
export const geographyPoint = customType<{ data: LatLng; driverData: string }>({
  dataType() {
    return 'geography(Point, 4326)';
  },

  // postgis wants longitude first
  toDriver({ lat, lng }) {
    return sql`ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography`;
  },

  // postgres sends the point back as hex EWKB: byte order, type, optional srid, then x and y
  fromDriver(hex) {
    const buf = Buffer.from(hex, 'hex');
    const littleEndian = buf[0] === 1;
    const type = littleEndian ? buf.readUInt32LE(1) : buf.readUInt32BE(1);
    const hasSrid = (type & 0x20000000) !== 0;
    const offset = hasSrid ? 9 : 5;

    const lng = littleEndian ? buf.readDoubleLE(offset) : buf.readDoubleBE(offset);
    const lat = littleEndian ? buf.readDoubleLE(offset + 8) : buf.readDoubleBE(offset + 8);

    return { lat, lng };
  },
});
