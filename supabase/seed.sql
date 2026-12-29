-- ============================================================================
-- UniRes: Seed Data for South African Universities, Campuses & Announcements
-- Idempotent seed script (safe to re-run)
-- ============================================================================

INSERT INTO public.universities (name, short_code, city, province, latitude, longitude)
VALUES
    ('Tshwane University of Technology', 'TUT', 'Pretoria', 'Gauteng', -25.7313, 28.1618),
    ('University of Pretoria', 'UP', 'Pretoria', 'Gauteng', -25.7545, 28.2314),
    ('University of the Witwatersrand', 'Wits', 'Johannesburg', 'Gauteng', -26.1929, 28.0305),
    ('University of Johannesburg', 'UJ', 'Johannesburg', 'Gauteng', -26.1833, 27.9990),
    ('University of Limpopo', 'UL', 'Polokwane', 'Limpopo', -23.8888, 29.7385),
    ('University of Cape Town', 'UCT', 'Cape Town', 'Western Cape', -33.9577, 18.4612),
    ('University of KwaZulu-Natal', 'UKZN', 'Durban', 'KwaZulu-Natal', -29.8672, 30.9807)
ON CONFLICT (short_code) DO UPDATE SET
    name = EXCLUDED.name,
    city = EXCLUDED.city,
    province = EXCLUDED.province;

-- Seed Major Campuses per University
WITH uni AS (
    SELECT id, short_code FROM public.universities
)
INSERT INTO public.campuses (university_id, name, short_code, city, province, latitude, longitude)
SELECT u.id, c.name, c.short_code, c.city, c.province, c.lat, c.lng
FROM (VALUES
    ('TUT', 'Pretoria West Main Campus', 'TUT-PTA', 'Pretoria', 'Gauteng', -25.7313, 28.1618),
    ('TUT', 'Soshanguve South Campus', 'TUT-SOSH', 'Soshanguve', 'Gauteng', -25.5403, 28.0967),
    ('TUT', 'Polokwane Campus', 'TUT-PLK', 'Polokwane', 'Limpopo', -23.8962, 29.4486),
    ('UP', 'Hatfield Main Campus', 'UP-HAT', 'Pretoria', 'Gauteng', -25.7545, 28.2314),
    ('UP', 'Groenkloof Campus', 'UP-GRK', 'Pretoria', 'Gauteng', -25.7702, 28.2219),
    ('Wits', 'Braamfontein Main Campus', 'WITS-BRAAM', 'Johannesburg', 'Gauteng', -26.1929, 28.0305),
    ('Wits', 'Parktown Education & Health Campus', 'WITS-PARK', 'Johannesburg', 'Gauteng', -26.1788, 28.0445),
    ('UJ', 'Auckland Park Kingsway Campus', 'UJ-APK', 'Johannesburg', 'Gauteng', -26.1833, 27.9990),
    ('UJ', 'Doornfontein Campus', 'UJ-DFC', 'Johannesburg', 'Gauteng', -26.1926, 28.0558),
    ('UL', 'Turfloop Campus', 'UL-TURF', 'Mankweng', 'Limpopo', -23.8888, 29.7385),
    ('UCT', 'Rondebosch Upper Campus', 'UCT-ROND', 'Cape Town', 'Western Cape', -33.9577, 18.4612),
    ('UKZN', 'Howard College Campus', 'UKZN-HC', 'Durban', 'KwaZulu-Natal', -29.8672, 30.9807),
    ('UKZN', 'Westville Campus', 'UKZN-WEST', 'Westville', 'KwaZulu-Natal', -29.8178, 30.9426)
) AS c(uni_code, name, short_code, city, province, lat, lng)
JOIN uni u ON u.short_code = c.uni_code
ON CONFLICT (university_id, short_code) DO UPDATE SET
    name = EXCLUDED.name,
    city = EXCLUDED.city,
    province = EXCLUDED.province;

-- Seed an active platform banner announcement
INSERT INTO public.announcements (title, message, audience, severity, is_active)
SELECT
    '2026 Academic Year Applications Open',
    'NSFAS, bursary, and private applications are now open across verified residences near TUT, UP, Wits, UJ, UL, UCT, and UKZN.',
    'all',
    'info',
    TRUE
WHERE NOT EXISTS (
    SELECT 1 FROM public.announcements WHERE title = '2026 Academic Year Applications Open'
);
