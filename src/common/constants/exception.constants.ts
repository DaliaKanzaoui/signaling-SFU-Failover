/**
 * Exceptions sources
 */
export const MISSING_SOURCE = 'Missing source';
export const MISSING_TYPE = 'Missing type';
export const UNREGISTERED_SOURCE = 'Unregistered source';
export const SOURCE_NOT_FOUND_EXCEPTION = 'Source Not Found Exception';
export const TARGET_NOT_FOUND_EXCEPTION = 'Target Not Found Exception';
export const TYPE_NOT_FOUND_EXCEPTION = 'Type Not Found Exception';
export const SOURCE_NOT_REGISTERED_EXCEPTION =
  'Source Not Registered Exception';
export const TARGET_NOT_REGISTERED_EXCEPTION =
  'Target Not Registered Exception';
export const ERROR = 'error';
export const MISSING_BEARER_HEADER =
  'Authorization: Bearer <token> header missing';
export const INVALID_BEARER_HEADER =
  'Authorization: Bearer <token> header invalid';
export const USER_FORBIDDEN = 'Forbidden';

/**
 * Unautorized error
 */
export const DESC_UNAUTHORIZED = 'Unauthorized';
export const MSG_UNAUTHORIZED = 'Token expired or unauthorized';
export const ERROR_CODE_UNAUTHORIZED = 40101;

/**
 * Unautorized error
 */
export const DESC_FORBIDDEN = 'Forbidden';
export const MSG_FORBIDDEN = 'Acces denied of this ressource';
export const ERROR_CODE_FORBIDDEN = 40301;

/**
 * Target Not Found
 */
export const DESC_TARGET_NOT_FOUND = 'Not Found';
export const MSG_TARGET_NOT_FOUND = 'Unregistered target';
export const ERROR_CODE_TARGET_NOT_FOUND = 40480;

/**
 * Missing Target
 */
export const DESC_MISSING_TARGET = 'Bad parameter';
export const MSG_MISSING_TARGET = 'Missing Target in message';
export const ERROR_CODE_MISSING_TARGET = 40080;

/**
 * Missing Type
 */
export const DESC_MISSING_TYPE = 'Bad Request';
export const MSG_MISSING_TYPE = 'Missing Type in message';
export const ERROR_CODE_MISSING_TYPE = 40081;

/**
 * Peer Id is already exist
 */
export const DESC_ALREADY_EXIST = 'Bad Request';
export const MSG_ALREADY_EXIST = 'Client ID already exist';
export const ERROR_CODE_ALREADY_EXIST = 40082;

/**
 * Status codes
 */
export const BAD_REQUEST_EXCEPTION = 400;
export const NOT_FOUND_EXCEPTION = 404;
export const STATUS_CODE_UNAUTHORIZED = 401;
export const STATUS_CODE_FORBIDDEN = 403;
