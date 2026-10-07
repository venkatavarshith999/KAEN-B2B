# Testing
Backend: `cd services/api && JWT_SECRET=<16+ chars> python -m unittest discover -s tests -t .` (24 tests, passing in the authoring sandbox). Not yet written: frontend component tests, API integration tests against FastAPI/PostgreSQL, and browser E2E.
