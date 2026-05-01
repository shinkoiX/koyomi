import {database} from '../database.js';
import {createLogger} from '../logger.js';

export interface UpsertBookMetadataIdentityInput {
  bookId: string;
  confidence: number;
  externalId: string;
  externalUrl: string;
  isbn: string;
  matchedAuthor: string;
  matchedTitle: string;
  sourceId: string;
}

const metadataIdentityLogger = createLogger({component: 'bookMetadataIdentityRepository'});

export function upsertBookMetadataIdentity(input: UpsertBookMetadataIdentityInput) {
  database
    .prepare(`
      INSERT INTO book_metadata_identities (
        book_id,
        source_id,
        external_id,
        external_url,
        isbn,
        matched_title,
        matched_author,
        confidence,
        updated_at
      )
      VALUES (
        @book_id,
        @source_id,
        @external_id,
        @external_url,
        @isbn,
        @matched_title,
        @matched_author,
        @confidence,
        @updated_at
      )
      ON CONFLICT(book_id, source_id) DO UPDATE SET
        external_id = excluded.external_id,
        external_url = excluded.external_url,
        isbn = excluded.isbn,
        matched_title = excluded.matched_title,
        matched_author = excluded.matched_author,
        confidence = excluded.confidence,
        updated_at = excluded.updated_at
    `)
    .run({
      book_id: input.bookId,
      confidence: input.confidence,
      external_id: input.externalId,
      external_url: input.externalUrl,
      isbn: input.isbn,
      matched_author: input.matchedAuthor,
      matched_title: input.matchedTitle,
      source_id: input.sourceId,
      updated_at: new Date().toISOString(),
    });

  metadataIdentityLogger.info(
    {
      bookId: input.bookId,
      confidence: input.confidence,
      externalId: input.externalId,
      isbn: input.isbn,
      sourceId: input.sourceId,
    },
    'Upserted book metadata identity',
  );
}
