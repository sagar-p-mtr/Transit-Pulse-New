USE transit_pulse;

INSERT INTO routes (id, route_code, start_stop, end_stop) VALUES
(1, '500A', 'Majestic', 'Electronic City'),
(2, '335E', 'Silk Board', 'Whitefield')
ON DUPLICATE KEY UPDATE route_code = VALUES(route_code);

INSERT INTO buses (id, bus_number, status, route_id) VALUES
(1, 'KA-01-F-1001', 'On Time', 1),
(2, 'KA-01-F-1002', 'Delayed', 2)
ON DUPLICATE KEY UPDATE status = VALUES(status);

INSERT INTO stops (route_id, stop_name, sequence, latitude, longitude) VALUES
(1, 'Majestic', 1, 12.9763470, 77.5711460),
(1, 'Lalbagh', 2, 12.9507430, 77.5847770),
(1, 'BTM Layout', 3, 12.9165750, 77.6101160),
(1, 'Electronic City', 4, 12.8399340, 77.6770320),
(2, 'Silk Board', 1, 12.9174760, 77.6228440),
(2, 'Marathahalli', 2, 12.9591720, 77.6974180),
(2, 'Whitefield', 3, 12.9698190, 77.7500460)
ON DUPLICATE KEY UPDATE stop_name = VALUES(stop_name);

INSERT INTO live_location (bus_id, latitude, longitude, speed_kmh) VALUES
(1, 12.9507430, 77.5847770, 34.5),
(2, 12.9591720, 77.6974180, 21.8)
ON DUPLICATE KEY UPDATE latitude = VALUES(latitude), longitude = VALUES(longitude), speed_kmh = VALUES(speed_kmh);

INSERT INTO crowd_data (bus_id, occupancy_percent) VALUES
(1, 38.0),
(2, 66.0);
