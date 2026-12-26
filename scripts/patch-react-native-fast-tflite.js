const fs = require('fs');
const path = require('path');

const packageDir = path.join(
  __dirname,
  '..',
  'node_modules',
  'react-native-fast-tflite',
);

if (!fs.existsSync(packageDir)) process.exit(0);

const hpp = path.join(packageDir, 'cpp', 'HybridTfliteModule.hpp');
let contents = fs.readFileSync(hpp, 'utf8');
if (!contents.includes('createModelFromFile')) {
  contents = contents.replace(
    '              const std::vector<TensorflowModelDelegate>& delegates) override;',
    '              const std::vector<TensorflowModelDelegate>& delegates) override;\n' +
      '  std::shared_ptr<HybridTfliteModelSpec>\n' +
      '  createModelFromFile(const std::string& path,\n' +
      '                      const std::vector<TensorflowModelDelegate>& delegates) override;',
  );
  fs.writeFileSync(hpp, contents);
}

const cpp = path.join(packageDir, 'cpp', 'HybridTfliteModule.cpp');
contents = fs.readFileSync(cpp, 'utf8');
if (!contents.includes('createModelFromFile')) {
  const addition =
    '\nstd::shared_ptr<HybridTfliteModelSpec>\n' +
    'HybridTfliteModule::createModelFromFile(\n' +
    '    const std::string& path,\n' +
    '    const std::vector<TensorflowModelDelegate>& delegates) {\n' +
    '  TfLiteModel* model = TfLiteModelCreateFromFile(path.c_str());\n' +
    '  if (model == nullptr) {\n' +
    '    throw std::runtime_error("Failed to create TFLite model from file: " + path);\n' +
    '  }\n' +
    '  TfLiteInterpreterOptions* options = TfLiteInterpreterOptionsCreate();\n' +
    '  for (const TensorflowModelDelegate& delegateType : delegates) {\n' +
    '    TfLiteDelegate* delegate = getDelegate(delegateType);\n' +
    '    TfLiteInterpreterOptionsAddDelegate(options, delegate);\n' +
    '  }\n' +
    '  TfLiteInterpreter* interpreter = TfLiteInterpreterCreate(model, options);\n' +
    '  TfLiteInterpreterOptionsDelete(options);\n' +
    '  TfLiteModelDelete(model);\n' +
    '  if (interpreter == nullptr) {\n' +
    '    throw std::runtime_error("Failed to create TFLite interpreter from file.");\n' +
    '  }\n' +
    '  return std::make_shared<HybridTfliteModel>(interpreter, nullptr, delegates);\n' +
    '}\n';
  contents = contents.replace('\n} // namespace margelo::nitro::tflite\n', addition + '\n} // namespace margelo::nitro::tflite\n');
  fs.writeFileSync(cpp, contents);
}

const generatedHpp = path.join(
  packageDir,
  'nitrogen',
  'generated',
  'shared',
  'c++',
  'HybridTfliteModuleSpec.hpp',
);
contents = fs.readFileSync(generatedHpp, 'utf8');
contents = contents.replace(/`r`n/g, '\n');
if (!contents.includes('createModelFromFile')) {
  contents = contents.replace(
    '      virtual std::shared_ptr<HybridTfliteModelSpec> createModel(const std::shared_ptr<ArrayBuffer>& modelData, const std::vector<TensorflowModelDelegate>& delegates) = 0;',
    '      virtual std::shared_ptr<HybridTfliteModelSpec> createModel(const std::shared_ptr<ArrayBuffer>& modelData, const std::vector<TensorflowModelDelegate>& delegates) = 0;\n' +
      '      virtual std::shared_ptr<HybridTfliteModelSpec> createModelFromFile(const std::string& path, const std::vector<TensorflowModelDelegate>& delegates) = 0;',
  );
}
fs.writeFileSync(generatedHpp, contents);

const generatedCpp = path.join(
  packageDir,
  'nitrogen',
  'generated',
  'shared',
  'c++',
  'HybridTfliteModuleSpec.cpp',
);
contents = fs.readFileSync(generatedCpp, 'utf8');
if (!contents.includes('createModelFromFile')) {
  contents = contents.replace(
    '      prototype.registerHybridMethod("createModel", &HybridTfliteModuleSpec::createModel);',
    '      prototype.registerHybridMethod("createModel", &HybridTfliteModuleSpec::createModel);\n' +
      '      prototype.registerHybridMethod("createModelFromFile", &HybridTfliteModuleSpec::createModelFromFile);',
  );
  fs.writeFileSync(generatedCpp, contents);
}

for (const relative of [
  'src/loadTensorflowModel.ts',
  'lib/commonjs/loadTensorflowModel.js',
  'lib/module/loadTensorflowModel.js',
]) {
  const file = path.join(packageDir, relative);
  contents = fs.readFileSync(file, 'utf8');
  if (!contents.includes('createModelFromFile')) {
    const old = '  const data = await assetLoader.loadAsset(uri);\n';
    const needle = relative.endsWith('.ts') ? old + '  return tfliteModule.createModel(data, delegates)\n' : old + '  return tfliteModule.createModel(data, delegates);\n';
    const replacement =
      old +
      (relative.endsWith('.ts')
        ? '  const data = await assetLoader.loadAsset(uri)\n'
        : '  const data = await assetLoader.loadAsset(uri);\n');
    // The first data line is already present; replace the return block separately.
    const block = relative.endsWith('.ts')
      ? '  const data = await assetLoader.loadAsset(uri)\n  return tfliteModule.createModel(data, delegates)'
      : '  const data = await assetLoader.loadAsset(uri);\n  return tfliteModule.createModel(data, delegates);';
    const direct =
      relative.endsWith('.ts')
        ? "  if (uri.startsWith('file://')) {\n    return tfliteModule.createModelFromFile(uri.slice(7), delegates)\n  }\n"
        : "  if (uri.startsWith('file://')) {\n    return tfliteModule.createModelFromFile(uri.slice(7), delegates);\n  }\n";
    contents = contents.replace(block, direct + block);
  }
  fs.writeFileSync(file, contents);
}
