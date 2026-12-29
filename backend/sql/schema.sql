-- Fresenal Theodolite MySQL Schema
CREATE DATABASE IF NOT EXISTS fresenal_theodolite
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE fresenal_theodolite;

CREATE TABLE IF NOT EXISTS observations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  station_name VARCHAR(120) NOT NULL,
  azimuth_deg DECIMAL(9, 5) NOT NULL,
  elevation_deg DECIMAL(8, 5) NOT NULL,
  fresnel_zone_radius_m DECIMAL(10, 4) NULL,
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_station_created (station_name, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
