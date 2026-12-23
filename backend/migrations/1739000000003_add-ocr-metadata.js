/* eslint-disable camelcase */

exports.up = (pgm) => {
  // Persist OCR metrics alongside study sets so the UI can display
  // OCR confidence/word counts when a set is fetched by ID (reload/bookmark).
  pgm.addColumn('study_sets', {
    ocr_metadata: { type: 'jsonb', notNull: false },
  });
};

exports.down = (pgm) => {
  pgm.dropColumn('study_sets', 'ocr_metadata');
};