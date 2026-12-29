export type TokenKind =
  | 'ident'
  | 'string'
  | 'number'
  | 'lbrace'
  | 'rbrace'
  | 'lbracket'
  | 'rbracket'
  | 'colon'
  | 'comma'
  | 'op'
  | 'newline'
  | 'eof';

export interface Token {
  kind: TokenKind;
  value: string;
  line: number;
  column: number;
}

export interface LexResult {
  tokens: Token[];
  errors: Array<{ line: number; column: number; message: string }>;
}

const MULTI_OPS = ['1--*', '*--1', '1--1', '*--*', '<->', '-->', '->', '--'];

export function tokenizeDsl(source: string): LexResult {
  const tokens: Token[] = [];
  const errors: Array<{ line: number; column: number; message: string }> = [];
  let i = 0;
  let line = 1;
  let column = 1;
  const len = source.length;

  const advance = () => {
    const ch = source[i++];
    if (ch === '\n') {
      line++;
      column = 1;
    } else {
      column++;
    }
    return ch;
  };

  while (i < len) {
    const ch = source[i];

    if (ch === ' ' || ch === '\t' || ch === '\r') {
      advance();
      continue;
    }

    if (ch === '\n') {
      const tokLine = line;
      const tokCol = column;
      advance();
      tokens.push({ kind: 'newline', value: '\n', line: tokLine, column: tokCol });
      continue;
    }

    // Line comments: // or #
    if (ch === '#' || (ch === '/' && source[i + 1] === '/')) {
      while (i < len && source[i] !== '\n') advance();
      continue;
    }

    // Check operators first (including 1--* etc.)
    let matchedOp: string | null = null;
    for (const op of MULTI_OPS) {
      if (source.startsWith(op, i)) {
        // Ensure we don't split an identifier like a1--* unless preceded by boundary
        const prev = i > 0 ? source[i - 1] : '';
        const isCardOp = op.includes('1') || op.includes('*');
        if (!isCardOp || !/[a-zA-Z0-9_]/.test(prev)) {
          matchedOp = op;
          break;
        }
      }
    }
    if (matchedOp) {
      const tokLine = line;
      const tokCol = column;
      for (let k = 0; k < matchedOp.length; k++) advance();
      tokens.push({ kind: 'op', value: matchedOp, line: tokLine, column: tokCol });
      continue;
    }

    // Single-char punctuation
    if (ch === '{') {
      tokens.push({ kind: 'lbrace', value: '{', line, column });
      advance();
      continue;
    }
    if (ch === '}') {
      tokens.push({ kind: 'rbrace', value: '}', line, column });
      advance();
      continue;
    }
    if (ch === '[') {
      tokens.push({ kind: 'lbracket', value: '[', line, column });
      advance();
      continue;
    }
    if (ch === ']') {
      tokens.push({ kind: 'rbracket', value: ']', line, column });
      advance();
      continue;
    }
    if (ch === ':') {
      tokens.push({ kind: 'colon', value: ':', line, column });
      advance();
      continue;
    }
    if (ch === ',') {
      tokens.push({ kind: 'comma', value: ',', line, column });
      advance();
      continue;
    }

    // Quoted string
    if (ch === '"') {
      const tokLine = line;
      const tokCol = column;
      advance();
      let str = '';
      let closed = false;
      while (i < len) {
        const c = source[i];
        if (c === '\\' && i + 1 < len) {
          advance();
          const esc = advance();
          if (esc === 'n') str += '\n';
          else if (esc === 't') str += '\t';
          else str += esc;
          continue;
        }
        if (c === '"') {
          advance();
          closed = true;
          break;
        }
        if (c === '\n') {
          break;
        }
        str += advance();
      }
      if (!closed) {
        errors.push({ line: tokLine, column: tokCol, message: 'Unterminated string literal.' });
      }
      tokens.push({ kind: 'string', value: str, line: tokLine, column: tokCol });
      continue;
    }

    // Color hex inside attrs e.g. #0E6B5C already handled as comment? Wait: inside brackets we allow unquoted values below
    // Identifiers (letters, digits, _, -, .)
    if (/[a-zA-Z0-9_.]/.test(ch)) {
      const tokLine = line;
      const tokCol = column;
      let word = '';
      while (i < len) {
        const c = source[i];
        // Stop before arrow operators like a->b or a-->b or a--b or a<->b
        if (c === '-' && (source[i + 1] === '>' || source[i + 1] === '-')) break;
        if (c === '<' && source[i + 1] === '-' && source[i + 2] === '>') break;
        if (!/[a-zA-Z0-9_.\-/]/.test(c)) break;
        word += advance();
      }
      tokens.push({ kind: 'ident', value: word, line: tokLine, column: tokCol });
      continue;
    }

    // Unknown character
    errors.push({
      line,
      column,
      message: `Unexpected character '${ch}'.`,
    });
    advance();
  }

  tokens.push({ kind: 'eof', value: '', line, column });
  return { tokens, errors };
}
