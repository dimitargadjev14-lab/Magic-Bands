import ts from 'typescript';

export function sourceReferences(content: string) {
  const tree = ts.createSourceFile(
    'source.tsx',
    content,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const imports: string[] = [];
  let http = false;
  function visit(node: ts.Node) {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    )
      imports.push(node.moduleSpecifier.text);
    if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) && node.expression.text === 'require'))
    ) {
      const argument = node.arguments[0];
      if (argument && ts.isStringLiteral(argument)) imports.push(argument.text);
    }
    if (
      ts.isIdentifier(node) &&
      ['fetch', 'axios', 'XMLHttpRequest', 'WebSocket'].includes(node.text)
    )
      http = true;
    ts.forEachChild(node, visit);
  }
  visit(tree);
  return { imports, http };
}
