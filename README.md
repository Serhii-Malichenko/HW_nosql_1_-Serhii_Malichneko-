# Spotify Tracks — MongoDB NoSQL Homework

## Project Overview

This project demonstrates working with MongoDB using a Spotify tracks dataset.

The main objectives are:
- Load raw CSV data into MongoDB.
- Transform flat data into a document-oriented schema using an aggregation pipeline.
- Perform queries using filtering, aggregation, array operators, and nested fields.
- Create compound indexes and analyze query performance using `explain("executionStats")`.

**Database:** `spotify`  
**Main collection:** `tracks`  
**Dataset size:** 113,999 documents

## Project Structure

```text
HW_nosql_1/
│
├── data/
│   └── dataset/
│       └── dataset.csv
│
├── scripts/
│   ├── 01_load_data.py
│   └── 02_transform.js
│
├── queries/
│   ├── part2_queries.js
│   └── part3_indexes.js
│
├── .env
├── .gitignore
├── requirements.txt
└── README.md
```

The dataset and `.env` file are excluded from Git.

## Requirements and Setup

### Technologies

- Python 3.14
- MongoDB Atlas
- MongoDB Shell (`mongosh`)
- PyMongo
- Pandas

### Python dependencies

Install the dependencies:

```bash
pip install -r requirements.txt
```

The `requirements.txt` file contains:

```text
pymongo==4.20.2
pandas==3.1.2
kaggle==1.6.14
python-dotenv==1.2.4
tqdm==4.66.4
```

### Environment configuration

Create a `.env` file in the project root:

```env
MONGO_URI=mongodb+srv://user:password@cluster.mongodb.net/
```

Replace the example connection string with your MongoDB Atlas connection string.

## Part 1 — Data Loading and Schema Design

### 1.1. Loading raw data

The Python script `scripts/01_load_data.py` loads the Spotify CSV dataset into MongoDB.

The script performs the following operations:

1. Loads environment variables from `.env`.
2. Connects to the MongoDB Atlas database `spotify`.
3. Removes the existing `tracks_raw` collection to allow a clean reload.
4. Reads the CSV file using Pandas.
5. Converts fields to appropriate data types:
   - Boolean: `explicit`
   - Integer: `popularity`, `duration_ms`, `key`, `mode`, `time_signature`
   - Float: audio feature fields such as `danceability`, `energy`, `tempo`, and others.
6. Removes records without an artist or track name.
7. Inserts documents in batches of 1,000.

**Result:** 113,999 documents successfully loaded into `tracks_raw`.

### 1.2. Schema transformation using Aggregation Pipeline

The JavaScript script `scripts/02_transform.js` transforms the raw collection into a document-oriented structure.

The transformation is performed directly in MongoDB using an aggregation pipeline.

Main operations:

1. **Projection (`$project`)** — selects the required fields.
2. **Array transformation (`$addFields`, `$map`, `$split`, `$trim`)** — converts the artists string into an array and removes extra spaces.
3. **Nested object creation (`$addFields`)** — groups audio characteristics into an `audio_features` object.
4. **Calculated fields**:
   - `duration_sec` — track duration in seconds, rounded to one decimal place.
   - `popularity_tier` — popularity category:
     - `high`: popularity >= 70
     - `medium`: popularity >= 40
     - `low`: popularity < 40
5. **Cleanup (`$unset`)** — removes the original flat audio fields and temporary `artists_raw` field.
6. **Output (`$out`)** — writes the transformed documents into the `tracks` collection.

**Result:** 113,999 transformed documents in the `tracks` collection.

### Database Schema

A transformed document has the following structure:

```json
{
  "_id": "ObjectId",
  "track_id": "string",
  "track_name": "string",
  "album_name": "string",
  "artists": [
    "Artist 1",
    "Artist 2"
  ],
  "popularity": 85,
  "duration_ms": 210000,
  "duration_sec": 210.0,
  "explicit": false,
  "track_genre": "pop",
  "popularity_tier": "high",
  "audio_features": {
    "danceability": 0.75,
    "energy": 0.82,
    "loudness": -5.2,
    "speechiness": 0.04,
    "acousticness": 0.12,
    "instrumentalness": 0.0,
    "liveness": 0.15,
    "valence": 0.68,
    "tempo": 120.5,
    "key": 5,
    "mode": 1,
    "time_signature": 4
  }
}
```

### Theoretical Questions

**1. Why are audio characteristics stored in a separate `audio_features` object instead of being stored as flat fields? When is this approach beneficial, and when can it cause problems?**

Grouping related audio characteristics into a nested object provides a more logical and organized document structure. All audio-related attributes are stored together, making the schema easier to understand and maintain.

This approach is beneficial when fields belong to the same logical entity, are frequently accessed together, or represent a distinct group of attributes. It also makes the document structure more expressive and supports queries using dot notation, for example:

```javascript
db.tracks.find({
  "audio_features.danceability": { $gte: 0.7 }
});
```

However, deeply nested structures can make queries and updates more complex. They may also require careful index design when nested fields are frequently used for filtering or sorting.

**2. Why are artists stored as an array instead of a string? What queries become easier?**

Artists are stored as an array because a track can have multiple performers.

An array represents this relationship naturally and allows MongoDB to