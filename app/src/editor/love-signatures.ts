// Generated with scripts/api-signatures.mjs from love2d-community/love-api 447486c (11.5).
export const callbackNames = [
  "love.conf",
  "love.directorydropped",
  "love.displayrotated",
  "love.draw",
  "love.errorhandler",
  "love.filedropped",
  "love.focus",
  "love.gamepadaxis",
  "love.gamepadpressed",
  "love.gamepadreleased",
  "love.joystickadded",
  "love.joystickaxis",
  "love.joystickhat",
  "love.joystickpressed",
  "love.joystickreleased",
  "love.joystickremoved",
  "love.keypressed",
  "love.keyreleased",
  "love.load",
  "love.lowmemory",
  "love.mousefocus",
  "love.mousemoved",
  "love.mousepressed",
  "love.mousereleased",
  "love.quit",
  "love.resize",
  "love.run",
  "love.textedited",
  "love.textinput",
  "love.threaderror",
  "love.touchmoved",
  "love.touchpressed",
  "love.touchreleased",
  "love.update",
  "love.visible",
  "love.wheelmoved"
]
export const parents: Record<string, string[]> = {
  "Data": [
    "Object"
  ],
  "Object": [],
  "RecordingDevice": [
    "Object"
  ],
  "Source": [
    "Object"
  ],
  "ByteData": [
    "Object",
    "Data"
  ],
  "CompressedData": [
    "Data",
    "Object"
  ],
  "DroppedFile": [
    "File",
    "Object"
  ],
  "File": [
    "Object"
  ],
  "FileData": [
    "Data",
    "Object"
  ],
  "GlyphData": [
    "Data",
    "Object"
  ],
  "Rasterizer": [
    "Object"
  ],
  "Canvas": [
    "Texture",
    "Drawable",
    "Object"
  ],
  "Drawable": [
    "Object"
  ],
  "Font": [
    "Object"
  ],
  "Image": [
    "Texture",
    "Drawable",
    "Object"
  ],
  "Mesh": [
    "Drawable",
    "Object"
  ],
  "ParticleSystem": [
    "Drawable",
    "Object"
  ],
  "Quad": [
    "Object"
  ],
  "Shader": [
    "Object"
  ],
  "SpriteBatch": [
    "Drawable",
    "Object"
  ],
  "Text": [
    "Drawable",
    "Object"
  ],
  "Texture": [
    "Drawable",
    "Object"
  ],
  "Video": [
    "Drawable",
    "Object"
  ],
  "CompressedImageData": [
    "Data",
    "Object"
  ],
  "ImageData": [
    "Data",
    "Object"
  ],
  "Joystick": [
    "Object"
  ],
  "BezierCurve": [
    "Object"
  ],
  "RandomGenerator": [
    "Object"
  ],
  "Transform": [
    "Object"
  ],
  "Cursor": [
    "Object"
  ],
  "Body": [
    "Object"
  ],
  "ChainShape": [
    "Shape",
    "Object"
  ],
  "CircleShape": [
    "Shape",
    "Object"
  ],
  "Contact": [
    "Object"
  ],
  "DistanceJoint": [
    "Joint",
    "Object"
  ],
  "EdgeShape": [
    "Shape",
    "Object"
  ],
  "Fixture": [
    "Object"
  ],
  "FrictionJoint": [
    "Joint",
    "Object"
  ],
  "GearJoint": [
    "Joint",
    "Object"
  ],
  "Joint": [
    "Object"
  ],
  "MotorJoint": [
    "Joint",
    "Object"
  ],
  "MouseJoint": [
    "Joint",
    "Object"
  ],
  "PolygonShape": [
    "Shape",
    "Object"
  ],
  "PrismaticJoint": [
    "Joint",
    "Object"
  ],
  "PulleyJoint": [
    "Joint",
    "Object"
  ],
  "RevoluteJoint": [
    "Joint",
    "Object"
  ],
  "RopeJoint": [
    "Joint",
    "Object"
  ],
  "Shape": [
    "Object"
  ],
  "WeldJoint": [
    "Joint",
    "Object"
  ],
  "WheelJoint": [
    "Joint",
    "Object"
  ],
  "World": [
    "Object"
  ],
  "Decoder": [
    "Object"
  ],
  "SoundData": [
    "Data",
    "Object"
  ],
  "Channel": [
    "Object"
  ],
  "Thread": [
    "Object"
  ],
  "VideoStream": [
    "Object"
  ]
}
export const signatures = `love.getVersion () → number, number, number, string
love.hasDeprecationOutput () → boolean
love.isVersionCompatible (version) → boolean | (major, minor, revision) → boolean
love.setDeprecationOutput (enable)
love.conf (t)
love.directorydropped (path)
love.displayrotated (index, orientation)
love.draw ()
love.errorhandler (msg) → function
love.filedropped (file)
love.focus (focus)
love.gamepadaxis (joystick, axis, value)
love.gamepadpressed (joystick, button)
love.gamepadreleased (joystick, button)
love.joystickadded (joystick)
love.joystickaxis (joystick, axis, value)
love.joystickhat (joystick, hat, direction)
love.joystickpressed (joystick, button)
love.joystickreleased (joystick, button)
love.joystickremoved (joystick)
love.keypressed (key, scancode, isrepeat) | (key, isrepeat)
love.keyreleased (key, scancode)
love.load (arg, unfilteredArg)
love.lowmemory ()
love.mousefocus (focus)
love.mousemoved (x, y, dx, dy, istouch)
love.mousepressed (x, y, button, istouch, presses)
love.mousereleased (x, y, button, istouch, presses)
love.quit () → boolean
love.resize (w, h)
love.run () → function
love.textedited (text, start, length)
love.textinput (text)
love.threaderror (thread, errorstr)
love.touchmoved (id, x, y, dx, dy, pressure)
love.touchpressed (id, x, y, dx, dy, pressure)
love.touchreleased (id, x, y, dx, dy, pressure)
love.update (dt)
love.visible (visible)
love.wheelmoved (x, y)
Data:clone () → Data
Data:getFFIPointer () → cdata
Data:getPointer () → light userdata
Data:getSize () → number
Data:getString () → string
Object:release () → boolean
Object:type () → string
Object:typeOf (name) → boolean
love.audio.getActiveEffects () → table
love.audio.getActiveSourceCount () → number
love.audio.getDistanceModel () → DistanceModel
love.audio.getDopplerScale () → number
love.audio.getEffect (name) → table
love.audio.getMaxSceneEffects () → number
love.audio.getMaxSourceEffects () → number
love.audio.getOrientation () → number, number, number, number, number, number
love.audio.getPosition () → number, number, number
love.audio.getRecordingDevices () → table
love.audio.getVelocity () → number, number, number
love.audio.getVolume () → number
love.audio.isEffectsSupported () → boolean
love.audio.newQueueableSource (samplerate, bitdepth, channels, buffercount) → Source
love.audio.newSource (filename, type) → Source | (file, type) → Source | (decoder, type) → Source | (data, type) → Source | (data) → Source
love.audio.pause () → table | (source, ...) | (sources)
love.audio.play (source) | (sources) | (source1, source2, ...)
love.audio.setDistanceModel (model)
love.audio.setDopplerScale (scale)
love.audio.setEffect (name, settings) → boolean | (name, enabled) → boolean
love.audio.setMixWithSystem (mix) → boolean
love.audio.setOrientation (fx, fy, fz, ux, uy, uz)
love.audio.setPosition (x, y, z)
love.audio.setVelocity (x, y, z)
love.audio.setVolume (volume)
love.audio.stop () | (source) | (source1, source2, ...) | (sources)
RecordingDevice:getBitDepth () → number
RecordingDevice:getChannelCount () → number
RecordingDevice:getData () → SoundData
RecordingDevice:getName () → string
RecordingDevice:getSampleCount () → number
RecordingDevice:getSampleRate () → number
RecordingDevice:isRecording () → boolean
RecordingDevice:start (samplecount, samplerate, bitdepth, channels) → boolean
RecordingDevice:stop () → SoundData
Source:clone () → Source
Source:getActiveEffects () → table
Source:getAirAbsorption () → number
Source:getAttenuationDistances () → number, number
Source:getChannelCount () → number
Source:getCone () → number, number, number
Source:getDirection () → number, number, number
Source:getDuration (unit) → number
Source:getEffect (name, filtersettings) → table
Source:getFilter () → table
Source:getFreeBufferCount () → number
Source:getPitch () → number
Source:getPosition () → number, number, number
Source:getRolloff () → number
Source:getType () → SourceType
Source:getVelocity () → number, number, number
Source:getVolume () → number
Source:getVolumeLimits () → number, number
Source:isLooping () → boolean
Source:isPlaying () → boolean
Source:isRelative () → boolean
Source:pause ()
Source:play () → boolean
Source:queue (sounddata) → boolean
Source:seek (offset, unit)
Source:setAirAbsorption (amount)
Source:setAttenuationDistances (ref, max)
Source:setCone (innerAngle, outerAngle, outerVolume)
Source:setDirection (x, y, z)
Source:setEffect (name, enable) → boolean | (name, filtersettings) → boolean
Source:setFilter (settings) → boolean | ()
Source:setLooping (loop)
Source:setPitch (pitch)
Source:setPosition (x, y, z)
Source:setRelative (enable)
Source:setRolloff (rolloff)
Source:setVelocity (x, y, z)
Source:setVolume (volume)
Source:setVolumeLimits (min, max)
Source:stop ()
Source:tell (unit) → number
love.data.compress (container, format, rawstring, level) → CompressedData or string | (container, format, data, level) → CompressedData or string
love.data.decode (container, format, sourceString) → ByteData or string | (container, format, sourceData) → ByteData or string
love.data.decompress (container, compressedData) → Data or string | (container, format, compressedString) → Data or string | (container, format, data) → Data or string
love.data.encode (container, format, sourceString, linelength) → ByteData or string | (container, format, sourceData, linelength) → ByteData or string
love.data.getPackedSize (format) → number
love.data.hash (hashFunction, string) → string | (hashFunction, data) → string
love.data.newByteData (datastring) → ByteData | (Data, offset, size) → ByteData | (size) → ByteData
love.data.newDataView (data, offset, size) → Data
love.data.pack (container, format, v1, ...) → Data or string
love.data.unpack (format, datastring, pos) → number or boolean or string, number or boolean or string, number | (format, data, pos) → number or boolean or string, number or boolean or string, number
CompressedData:getFormat () → CompressedDataFormat
love.event.clear ()
love.event.poll () → function
love.event.pump ()
love.event.push (n, a, b, c, d, e, f, ...)
love.event.quit (exitstatus) | (\'restart\')
love.event.wait () → Event, Variant, Variant, Variant, Variant, Variant, Variant, Variant
love.filesystem.append (name, data, size) → boolean, string
love.filesystem.areSymlinksEnabled () → boolean
love.filesystem.createDirectory (name) → boolean
love.filesystem.getAppdataDirectory () → string
love.filesystem.getCRequirePath () → string
love.filesystem.getDirectoryItems (dir) → table | (dir, callback) → table
love.filesystem.getIdentity () → string
love.filesystem.getInfo (path, filtertype) → table | (path, info) → table | (path, filtertype, info) → table
love.filesystem.getRealDirectory (filepath) → string
love.filesystem.getRequirePath () → string
love.filesystem.getSaveDirectory () → string
love.filesystem.getSource () → string
love.filesystem.getSourceBaseDirectory () → string
love.filesystem.getUserDirectory () → string
love.filesystem.getWorkingDirectory () → string
love.filesystem.init (appname)
love.filesystem.isFused () → boolean
love.filesystem.lines (name) → function
love.filesystem.load (name) → function, string
love.filesystem.mount (archive, mountpoint, appendToPath) → boolean | (filedata, mountpoint, appendToPath) → boolean | (data, archivename, mountpoint, appendToPath) → boolean
love.filesystem.newFile (filename) → File | (filename, mode) → File, string
love.filesystem.newFileData (contents, name) → FileData | (originaldata, name) → FileData | (filepath) → FileData, string
love.filesystem.read (name, size) → string, number, nil, string | (container, name, size) → FileData or string, number, nil, string
love.filesystem.remove (name) → boolean
love.filesystem.setCRequirePath (paths)
love.filesystem.setIdentity (name)
love.filesystem.setRequirePath (paths)
love.filesystem.setSource (path)
love.filesystem.setSymlinksEnabled (enable)
love.filesystem.unmount (archive) → boolean
love.filesystem.write (name, data, size) → boolean, string
File:close () → boolean
File:flush () → boolean, string
File:getBuffer () → BufferMode, number
File:getFilename () → string
File:getMode () → FileMode
File:getSize () → number
File:isEOF () → boolean
File:isOpen () → boolean
File:lines () → function
File:open (mode) → boolean, string
File:read (bytes) → string, number | (container, bytes) → FileData or string, number
File:seek (pos) → boolean
File:setBuffer (mode, size) → boolean, string
File:tell () → number
File:write (data, size) → boolean, string
FileData:getExtension () → string
FileData:getFilename () → string
love.font.newBMFontRasterizer (imageData, glyphs, dpiscale) → Rasterizer | (fileName, glyphs, dpiscale) → Rasterizer
love.font.newGlyphData (rasterizer, glyph)
love.font.newImageRasterizer (imageData, glyphs, extraSpacing, dpiscale) → Rasterizer
love.font.newRasterizer (filename) → Rasterizer | (data) → Rasterizer | (size, hinting, dpiscale) → Rasterizer | (fileName, size, hinting, dpiscale) → Rasterizer | (fileData, size, hinting, dpiscale) → Rasterizer | (imageData, glyphs, dpiscale) → Rasterizer | (fileName, glyphs, dpiscale) → Rasterizer
love.font.newTrueTypeRasterizer (size, hinting, dpiscale) → Rasterizer | (fileName, size, hinting, dpiscale) → Rasterizer | (fileData, size, hinting, dpiscale) → Rasterizer
GlyphData:getAdvance () → number
GlyphData:getBearing () → number, number
GlyphData:getBoundingBox () → number, number, number, number
GlyphData:getDimensions () → number, number
GlyphData:getFormat () → PixelFormat
GlyphData:getGlyph () → number
GlyphData:getGlyphString () → string
GlyphData:getHeight () → number
GlyphData:getWidth () → number
Rasterizer:getAdvance () → number
Rasterizer:getAscent () → number
Rasterizer:getDescent () → number
Rasterizer:getGlyphCount () → number
Rasterizer:getGlyphData (glyph) → GlyphData | (glyphNumber) → GlyphData
Rasterizer:getHeight () → number
Rasterizer:getLineHeight () → number
Rasterizer:hasGlyphs (glyph1, ...) → boolean
love.graphics.applyTransform (transform)
love.graphics.arc (drawmode, x, y, radius, angle1, angle2, segments) | (drawmode, arctype, x, y, radius, angle1, angle2, segments)
love.graphics.captureScreenshot (filename) | (callback) | (channel)
love.graphics.circle (mode, x, y, radius) | (mode, x, y, radius, segments)
love.graphics.clear () | (r, g, b, a, clearstencil, cleardepth) | (color, ..., clearstencil, cleardepth) | (clearcolor, clearstencil, cleardepth)
love.graphics.discard (discardcolor, discardstencil) | (discardcolors, discardstencil)
love.graphics.draw (drawable, x, y, r, sx, sy, ox, oy, kx, ky) | (texture, quad, x, y, r, sx, sy, ox, oy, kx, ky) | (drawable, transform) | (texture, quad, transform)
love.graphics.drawInstanced (mesh, instancecount, x, y, r, sx, sy, ox, oy, kx, ky) | (mesh, instancecount, transform)
love.graphics.drawLayer (texture, layerindex, x, y, r, sx, sy, ox, oy, kx, ky) | (texture, layerindex, quad, x, y, r, sx, sy, ox, oy, kx, ky) | (texture, layerindex, transform) | (texture, layerindex, quad, transform)
love.graphics.ellipse (mode, x, y, radiusx, radiusy) | (mode, x, y, radiusx, radiusy, segments)
love.graphics.flushBatch ()
love.graphics.getBackgroundColor () → number, number, number, number
love.graphics.getBlendMode () → BlendMode, BlendAlphaMode
love.graphics.getCanvas () → Canvas
love.graphics.getCanvasFormats () → table | (readable) → table
love.graphics.getColor () → number, number, number, number
love.graphics.getColorMask () → boolean, boolean, boolean, boolean
love.graphics.getDPIScale () → number
love.graphics.getDefaultFilter () → FilterMode, FilterMode, number
love.graphics.getDepthMode () → CompareMode, boolean
love.graphics.getDimensions () → number, number
love.graphics.getFont () → Font
love.graphics.getFrontFaceWinding () → VertexWinding
love.graphics.getHeight () → number
love.graphics.getImageFormats () → table
love.graphics.getLineJoin () → LineJoin
love.graphics.getLineStyle () → LineStyle
love.graphics.getLineWidth () → number
love.graphics.getMeshCullMode () → CullMode
love.graphics.getPixelDimensions () → number, number
love.graphics.getPixelHeight () → number
love.graphics.getPixelWidth () → number
love.graphics.getPointSize () → number
love.graphics.getRendererInfo () → string, string, string, string
love.graphics.getScissor () → number, number, number, number
love.graphics.getShader () → Shader
love.graphics.getStackDepth () → number
love.graphics.getStats () → table | (stats) → table
love.graphics.getStencilTest () → CompareMode, number
love.graphics.getSupported () → table
love.graphics.getSystemLimits () → table
love.graphics.getTextureTypes () → table
love.graphics.getWidth () → number
love.graphics.intersectScissor (x, y, width, height)
love.graphics.inverseTransformPoint (screenX, screenY) → number, number
love.graphics.isActive () → boolean
love.graphics.isGammaCorrect () → boolean
love.graphics.isWireframe () → boolean
love.graphics.line (x1, y1, x2, y2, ...) | (points)
love.graphics.newArrayImage (slices, settings) → Image
love.graphics.newCanvas () → Canvas | (width, height) → Canvas | (width, height, settings) → Canvas | (width, height, layers, settings) → Canvas
love.graphics.newCubeImage (filename, settings) → Image | (faces, settings) → Image
love.graphics.newFont (filename) → Font | (filename, size, hinting, dpiscale) → Font | (filename, imagefilename) → Font | (size, hinting, dpiscale) → Font
love.graphics.newImage (filename, settings) → Image | (fileData, settings) → Image | (imageData, settings) → Image | (compressedImageData, settings) → Image
love.graphics.newImageFont (filename, glyphs, extraspacing) → Font | (imageData, glyphs, extraspacing) → Font
love.graphics.newMesh (vertices, mode, usage) → Mesh | (vertexcount, mode, usage) → Mesh | (vertexformat, vertices, mode, usage) → Mesh | (vertexformat, vertexcount, mode, usage) → Mesh | (vertexcount, texture, mode) → Mesh
love.graphics.newParticleSystem (image, buffer) → ParticleSystem | (texture, buffer) → ParticleSystem
love.graphics.newQuad (x, y, width, height, sw, sh) → Quad | (x, y, width, height, texture) → Quad
love.graphics.newShader (code) → Shader | (pixelcode, vertexcode) → Shader
love.graphics.newSpriteBatch (image, maxsprites) → SpriteBatch | (image, maxsprites, usage) → SpriteBatch | (texture, maxsprites, usage) → SpriteBatch
love.graphics.newText (font, textstring) → Text | (font, coloredtext) → Text
love.graphics.newVideo (filename) → Video | (videostream) → Video | (filename, settings) → Video | (filename, loadaudio) → Video | (videostream, loadaudio) → Video
love.graphics.newVolumeImage (layers, settings) → Image
love.graphics.origin ()
love.graphics.points (x, y, ...) | (points)
love.graphics.polygon (mode, ...) | (mode, vertices)
love.graphics.pop ()
love.graphics.present ()
love.graphics.print (text, x, y, r, sx, sy, ox, oy, kx, ky) | (coloredtext, x, y, angle, sx, sy, ox, oy, kx, ky) | (text, transform) | (coloredtext, transform) | (text, font, transform) | (coloredtext, font, transform)
love.graphics.printf (text, x, y, limit, align, r, sx, sy, ox, oy, kx, ky) | (text, font, x, y, limit, align, r, sx, sy, ox, oy, kx, ky) | (text, transform, limit, align) | (text, font, transform, limit, align) | (coloredtext, x, y, limit, align, angle, sx, sy, ox, oy, kx, ky) | (coloredtext, font, x, y, limit, align, angle, sx, sy, ox, oy, kx, ky) | (coloredtext, transform, limit, align) | (coloredtext, font, transform, limit, align)
love.graphics.push () | (stack)
love.graphics.rectangle (mode, x, y, width, height) | (mode, x, y, width, height, rx, ry, segments)
love.graphics.replaceTransform (transform)
love.graphics.reset ()
love.graphics.rotate (angle)
love.graphics.scale (sx, sy)
love.graphics.setBackgroundColor (red, green, blue, alpha) | (rgba)
love.graphics.setBlendMode (mode) | (mode, alphamode)
love.graphics.setCanvas (canvas, mipmap) | () | (canvas1, canvas2, ...) | (canvas, slice, mipmap) | (setup)
love.graphics.setColor (red, green, blue, alpha) | (rgba)
love.graphics.setColorMask (red, green, blue, alpha) | ()
love.graphics.setDefaultFilter (min, mag, anisotropy)
love.graphics.setDepthMode (comparemode, write) | ()
love.graphics.setFont (font)
love.graphics.setFrontFaceWinding (winding)
love.graphics.setLineJoin (join)
love.graphics.setLineStyle (style)
love.graphics.setLineWidth (width)
love.graphics.setMeshCullMode (mode)
love.graphics.setNewFont (size) → Font | (filename, size) → Font | (file, size) → Font | (data, size) → Font | (rasterizer) → Font
love.graphics.setPointSize (size)
love.graphics.setScissor (x, y, width, height) | ()
love.graphics.setShader (shader) | ()
love.graphics.setStencilTest (comparemode, comparevalue) | ()
love.graphics.setWireframe (enable)
love.graphics.shear (kx, ky)
love.graphics.stencil (stencilfunction, action, value, keepvalues)
love.graphics.transformPoint (globalX, globalY) → number, number
love.graphics.translate (dx, dy)
love.graphics.validateShader (gles, code) → boolean, string | (gles, pixelcode, vertexcode) → boolean, string
Canvas:generateMipmaps ()
Canvas:getMSAA () → number
Canvas:getMipmapMode () → MipmapMode
Canvas:newImageData () → ImageData | (slice, mipmap, x, y, width, height) → ImageData
Canvas:renderTo (func, ...)
Font:getAscent () → number
Font:getBaseline () → number
Font:getDPIScale () → number
Font:getDescent () → number
Font:getFilter () → FilterMode, FilterMode, number
Font:getHeight () → number
Font:getKerning (leftchar, rightchar) → number | (leftglyph, rightglyph) → number
Font:getLineHeight () → number
Font:getWidth (text) → number
Font:getWrap (text, wraplimit) → number, table | (coloredtext, wraplimit) → number, table
Font:hasGlyphs (text) → boolean | (character1, character2) → boolean | (codepoint1, codepoint2) → boolean
Font:setFallbacks (fallbackfont1, ...)
Font:setFilter (min, mag, anisotropy)
Font:setLineHeight (height)
Image:isCompressed () → boolean
Image:isFormatLinear () → boolean
Image:replacePixels (data, slice, mipmap, x, y, reloadmipmaps)
Mesh:attachAttribute (name, mesh) | (name, mesh, step, attachname)
Mesh:detachAttribute (name) → boolean
Mesh:flush ()
Mesh:getDrawMode () → MeshDrawMode
Mesh:getDrawRange () → number, number
Mesh:getTexture () → Texture
Mesh:getVertex (index) → number, number | (index) → number, number, number, number, number, number, number, number
Mesh:getVertexAttribute (vertexindex, attributeindex) → number, number, number
Mesh:getVertexCount () → number
Mesh:getVertexFormat () → table
Mesh:getVertexMap () → table
Mesh:isAttributeEnabled (name) → boolean
Mesh:setAttributeEnabled (name, enable)
Mesh:setDrawMode (mode)
Mesh:setDrawRange (start, count) | ()
Mesh:setTexture (texture) | ()
Mesh:setVertex (index, attributecomponent, ...) | (index, vertex) | (index, x, y, u, v, r, g, b, a)
Mesh:setVertexAttribute (vertexindex, attributeindex, value1, value2, ...)
Mesh:setVertexMap (map) | (vi1, vi2, vi3) | (data, datatype)
Mesh:setVertices (vertices, startvertex, count) | (data, startvertex) | (vertices)
ParticleSystem:clone () → ParticleSystem
ParticleSystem:emit (numparticles)
ParticleSystem:getBufferSize () → number
ParticleSystem:getColors () → number, number, number, number, number, number, number, number, number, number, number, number
ParticleSystem:getCount () → number
ParticleSystem:getDirection () → number
ParticleSystem:getEmissionArea () → AreaSpreadDistribution, number, number, number, boolean
ParticleSystem:getEmissionRate () → number
ParticleSystem:getEmitterLifetime () → number
ParticleSystem:getInsertMode () → ParticleInsertMode
ParticleSystem:getLinearAcceleration () → number, number, number, number
ParticleSystem:getLinearDamping () → number, number
ParticleSystem:getOffset () → number, number
ParticleSystem:getParticleLifetime () → number, number
ParticleSystem:getPosition () → number, number
ParticleSystem:getQuads () → table
ParticleSystem:getRadialAcceleration () → number, number
ParticleSystem:getRotation () → number, number
ParticleSystem:getSizeVariation () → number
ParticleSystem:getSizes () → number, number, number
ParticleSystem:getSpeed () → number, number
ParticleSystem:getSpin () → number, number, number
ParticleSystem:getSpinVariation () → number
ParticleSystem:getSpread () → number
ParticleSystem:getTangentialAcceleration () → number, number
ParticleSystem:getTexture () → Texture
ParticleSystem:hasRelativeRotation () → boolean
ParticleSystem:isActive () → boolean
ParticleSystem:isPaused () → boolean
ParticleSystem:isStopped () → boolean
ParticleSystem:moveTo (x, y)
ParticleSystem:pause ()
ParticleSystem:reset ()
ParticleSystem:setBufferSize (size)
ParticleSystem:setColors (r1, g1, b1, a1, ...) | (rgba1, ...)
ParticleSystem:setDirection (direction)
ParticleSystem:setEmissionArea (distribution, dx, dy, angle, directionRelativeToCenter)
ParticleSystem:setEmissionRate (rate)
ParticleSystem:setEmitterLifetime (life)
ParticleSystem:setInsertMode (mode)
ParticleSystem:setLinearAcceleration (xmin, ymin, xmax, ymax)
ParticleSystem:setLinearDamping (min, max)
ParticleSystem:setOffset (x, y)
ParticleSystem:setParticleLifetime (min, max)
ParticleSystem:setPosition (x, y)
ParticleSystem:setQuads (quad1, ...) | (quads)
ParticleSystem:setRadialAcceleration (min, max)
ParticleSystem:setRelativeRotation (enable)
ParticleSystem:setRotation (min, max)
ParticleSystem:setSizeVariation (variation)
ParticleSystem:setSizes (size1, size2, size8)
ParticleSystem:setSpeed (min, max)
ParticleSystem:setSpin (min, max)
ParticleSystem:setSpinVariation (variation)
ParticleSystem:setSpread (spread)
ParticleSystem:setTangentialAcceleration (min, max)
ParticleSystem:setTexture (texture)
ParticleSystem:start ()
ParticleSystem:stop ()
ParticleSystem:update (dt)
Quad:getTextureDimensions () → number, number
Quad:getViewport () → number, number, number, number
Quad:setViewport (x, y, w, h, sw, sh)
Shader:getWarnings () → string
Shader:hasUniform (name) → boolean
Shader:send (name, number, ...) | (name, vector, ...) | (name, matrix, ...) | (name, texture) | (name, boolean, ...) | (name, matrixlayout, matrix, ...) | (name, data, offset, size) | (name, data, matrixlayout, offset, size) | (name, matrixlayout, data, offset, size)
Shader:sendColor (name, color, ...)
SpriteBatch:add (x, y, r, sx, sy, ox, oy, kx, ky) → number | (quad, x, y, r, sx, sy, ox, oy, kx, ky) → number
SpriteBatch:addLayer (layerindex, x, y, r, sx, sy, ox, oy, kx, ky) → number | (layerindex, quad, x, y, r, sx, sy, ox, oy, kx, ky) → number | (layerindex, transform) → number | (layerindex, quad, transform) → number
SpriteBatch:attachAttribute (name, mesh)
SpriteBatch:clear ()
SpriteBatch:flush ()
SpriteBatch:getBufferSize () → number
SpriteBatch:getColor () → number, number, number, number
SpriteBatch:getCount () → number
SpriteBatch:getTexture () → Texture
SpriteBatch:set (spriteindex, x, y, r, sx, sy, ox, oy, kx, ky) | (spriteindex, quad, x, y, r, sx, sy, ox, oy, kx, ky)
SpriteBatch:setColor (r, g, b, a) | ()
SpriteBatch:setDrawRange (start, count) | ()
SpriteBatch:setLayer (spriteindex, layerindex, x, y, r, sx, sy, ox, oy, kx, ky) | (spriteindex, layerindex, quad, x, y, r, sx, sy, ox, oy, kx, ky) | (spriteindex, layerindex, transform) | (spriteindex, layerindex, quad, transform)
SpriteBatch:setTexture (texture)
Text:add (textstring, x, y, angle, sx, sy, ox, oy, kx, ky) → number | (coloredtext, x, y, angle, sx, sy, ox, oy, kx, ky) → number
Text:addf (textstring, wraplimit, align, x, y, angle, sx, sy, ox, oy, kx, ky) → number | (coloredtext, wraplimit, align, x, y, angle, sx, sy, ox, oy, kx, ky) → number
Text:clear ()
Text:getDimensions () → number, number | (index) → number, number
Text:getFont () → Font
Text:getHeight () → number | (index) → number
Text:getWidth () → number | (index) → number
Text:set (textstring) | (coloredtext)
Text:setFont (font)
Text:setf (textstring, wraplimit, align) | (coloredtext, wraplimit, align)
Texture:getDPIScale () → number
Texture:getDepth () → number
Texture:getDepthSampleMode () → CompareMode
Texture:getDimensions () → number, number
Texture:getFilter () → FilterMode, FilterMode, number
Texture:getFormat () → PixelFormat
Texture:getHeight () → number
Texture:getLayerCount () → number
Texture:getMipmapCount () → number
Texture:getMipmapFilter () → FilterMode, number
Texture:getPixelDimensions () → number, number
Texture:getPixelHeight () → number
Texture:getPixelWidth () → number
Texture:getTextureType () → TextureType
Texture:getWidth () → number
Texture:getWrap () → WrapMode, WrapMode, WrapMode
Texture:isReadable () → boolean
Texture:setDepthSampleMode (compare)
Texture:setFilter (min, mag, anisotropy)
Texture:setMipmapFilter (filtermode, sharpness) | ()
Texture:setWrap (horiz, vert, depth)
Video:getDimensions () → number, number
Video:getFilter () → FilterMode, FilterMode, number
Video:getHeight () → number
Video:getSource () → Source
Video:getStream () → VideoStream
Video:getWidth () → number
Video:isPlaying () → boolean
Video:pause ()
Video:play ()
Video:rewind ()
Video:seek (offset)
Video:setFilter (min, mag, anisotropy)
Video:setSource (source)
Video:tell () → number
love.image.isCompressed (filename) → boolean | (fileData) → boolean
love.image.newCompressedData (filename) → CompressedImageData | (fileData) → CompressedImageData
love.image.newImageData (width, height) → ImageData | (width, height, format, data) → ImageData | (width, height, data) → ImageData | (filename) → ImageData | (filedata) → ImageData
CompressedImageData:getDimensions () → number, number | (level) → number, number
CompressedImageData:getFormat () → CompressedImageFormat
CompressedImageData:getHeight () → number | (level) → number
CompressedImageData:getMipmapCount () → number
CompressedImageData:getWidth () → number | (level) → number
ImageData:encode (format, filename) → FileData | (outFile) | (outFile, format)
ImageData:getDimensions () → number, number
ImageData:getHeight () → number
ImageData:getPixel (x, y) → number, number, number, number
ImageData:getWidth () → number
ImageData:mapPixel (pixelFunction, x, y, width, height)
ImageData:paste (source, dx, dy, sx, sy, sw, sh)
ImageData:setPixel (x, y, r, g, b, a) | (x, y, color)
ImageData:getFormat () → PixelFormat
love.joystick.getGamepadMappingString (guid) → string
love.joystick.getJoystickCount () → number
love.joystick.getJoysticks () → table
love.joystick.loadGamepadMappings (filename) | (mappings)
love.joystick.saveGamepadMappings (filename) → string | () → string
love.joystick.setGamepadMapping (guid, button, inputtype, inputindex, hatdir) → boolean | (guid, axis, inputtype, inputindex, hatdir) → boolean
Joystick:getAxes () → number, number, number
Joystick:getAxis (axis) → number
Joystick:getAxisCount () → number
Joystick:getButtonCount () → number
Joystick:getDeviceInfo () → number, number, number
Joystick:getGUID () → string
Joystick:getGamepadAxis (axis) → number
Joystick:getGamepadMapping (axis) → JoystickInputType, number, JoystickHat | (button) → JoystickInputType, number, JoystickHat
Joystick:getGamepadMappingString () → string
Joystick:getHat (hat) → JoystickHat
Joystick:getHatCount () → number
Joystick:getID () → number, number
Joystick:getName () → string
Joystick:getVibration () → number, number
Joystick:isConnected () → boolean
Joystick:isDown (buttonN) → boolean
Joystick:isGamepad () → boolean
Joystick:isGamepadDown (buttonN) → boolean
Joystick:isVibrationSupported () → boolean
Joystick:setVibration (left, right) → boolean | () → boolean | (left, right, duration) → boolean
love.keyboard.getKeyFromScancode (scancode) → KeyConstant
love.keyboard.getScancodeFromKey (key) → Scancode
love.keyboard.hasKeyRepeat () → boolean
love.keyboard.hasScreenKeyboard () → boolean
love.keyboard.hasTextInput () → boolean
love.keyboard.isDown (key) → boolean | (key, ...) → boolean | (keys) → boolean
love.keyboard.isScancodeDown (scancode, ...) → boolean
love.keyboard.setKeyRepeat (enable)
love.keyboard.setTextInput (enable) | (enable, x, y, w, h)
love.math.colorFromBytes (rb, gb, bb, ab) → number, number, number, number
love.math.colorToBytes (r, g, b, a) → number, number, number, number
love.math.gammaToLinear (r, g, b) → number, number, number | (color) → number, number, number | (c) → number
love.math.getRandomSeed () → number, number
love.math.getRandomState () → string
love.math.isConvex (vertices) → boolean | (x1, y1, x2, y2, ...) → boolean
love.math.linearToGamma (lr, lg, lb) → number, number, number | (color) → number, number, number | (lc) → number
love.math.newBezierCurve (vertices) → BezierCurve | (x1, y1, x2, y2, ...) → BezierCurve
love.math.newRandomGenerator () → RandomGenerator | (seed) → RandomGenerator | (low, high) → RandomGenerator
love.math.newTransform () → Transform | (x, y, angle, sx, sy, ox, oy, kx, ky) → Transform
love.math.noise (x) → number | (x, y) → number | (x, y, z) → number | (x, y, z, w) → number
love.math.random () → number | (max) → number | (min, max) → number
love.math.randomNormal (stddev, mean) → number
love.math.setRandomSeed (seed) | (low, high)
love.math.setRandomState (state)
love.math.triangulate (polygon) → table | (x1, y1, x2, y2, x3, y3) → table
BezierCurve:evaluate (t) → number, number
BezierCurve:getControlPoint (i) → number, number
BezierCurve:getControlPointCount () → number
BezierCurve:getDegree () → number
BezierCurve:getDerivative () → BezierCurve
BezierCurve:getSegment (startpoint, endpoint) → BezierCurve
BezierCurve:insertControlPoint (x, y, i)
BezierCurve:removeControlPoint (index)
BezierCurve:render (depth) → table
BezierCurve:renderSegment (startpoint, endpoint, depth) → table
BezierCurve:rotate (angle, ox, oy)
BezierCurve:scale (s, ox, oy)
BezierCurve:setControlPoint (i, x, y)
BezierCurve:translate (dx, dy)
RandomGenerator:getSeed () → number, number
RandomGenerator:getState () → string
RandomGenerator:random () → number | (max) → number | (min, max) → number
RandomGenerator:randomNormal (stddev, mean) → number
RandomGenerator:setSeed (seed) | (low, high)
RandomGenerator:setState (state)
Transform:apply (other) → Transform
Transform:clone () → Transform
Transform:getMatrix () → number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number
Transform:inverse () → Transform
Transform:inverseTransformPoint (localX, localY) → number, number
Transform:isAffine2DTransform () → boolean
Transform:reset () → Transform
Transform:rotate (angle) → Transform
Transform:scale (sx, sy) → Transform
Transform:setMatrix (e1_1, e1_2, e1_3, e1_4, e2_1, e2_2, e2_3, e2_4, e3_1, e3_2, e3_3, e3_4, e4_1, e4_2, e4_3, e4_4) → Transform | (layout, e1_1, e1_2, e1_3, e1_4, e2_1, e2_2, e2_3, e2_4, e3_1, e3_2, e3_3, e3_4, e4_1, e4_2, e4_3, e4_4) → Transform | (layout, matrix) → Transform
Transform:setTransformation (x, y, angle, sx, sy, ox, oy, kx, ky) → Transform
Transform:shear (kx, ky) → Transform
Transform:transformPoint (globalX, globalY) → number, number
Transform:translate (dx, dy) → Transform
love.mouse.getCursor () → Cursor
love.mouse.getPosition () → number, number
love.mouse.getRelativeMode () → boolean
love.mouse.getSystemCursor (ctype) → Cursor
love.mouse.getX () → number
love.mouse.getY () → number
love.mouse.isCursorSupported () → boolean
love.mouse.isDown (button, ...) → boolean
love.mouse.isGrabbed () → boolean
love.mouse.isVisible () → boolean
love.mouse.newCursor (imageData, hotx, hoty) → Cursor | (filename, hotx, hoty) → Cursor | (fileData, hotx, hoty) → Cursor
love.mouse.setCursor (cursor) | ()
love.mouse.setGrabbed (grab)
love.mouse.setPosition (x, y)
love.mouse.setRelativeMode (enable)
love.mouse.setVisible (visible)
love.mouse.setX (x)
love.mouse.setY (y)
Cursor:getType () → CursorType
love.physics.getDistance (fixture1, fixture2) → number, number, number, number, number
love.physics.getMeter () → number
love.physics.newBody (world, x, y, type) → Body
love.physics.newChainShape (loop, x1, y1, x2, y2, ...) → ChainShape | (loop, points) → ChainShape
love.physics.newCircleShape (radius) → CircleShape | (x, y, radius) → CircleShape
love.physics.newDistanceJoint (body1, body2, x1, y1, x2, y2, collideConnected) → DistanceJoint
love.physics.newEdgeShape (x1, y1, x2, y2) → EdgeShape
love.physics.newFixture (body, shape, density) → Fixture
love.physics.newFrictionJoint (body1, body2, x, y, collideConnected) → FrictionJoint | (body1, body2, x1, y1, x2, y2, collideConnected) → FrictionJoint
love.physics.newGearJoint (joint1, joint2, ratio, collideConnected) → GearJoint
love.physics.newMotorJoint (body1, body2, correctionFactor) → MotorJoint | (body1, body2, correctionFactor, collideConnected) → MotorJoint
love.physics.newMouseJoint (body, x, y) → MouseJoint
love.physics.newPolygonShape (x1, y1, x2, y2, x3, y3, ...) → PolygonShape | (vertices) → PolygonShape
love.physics.newPrismaticJoint (body1, body2, x, y, ax, ay, collideConnected) → PrismaticJoint | (body1, body2, x1, y1, x2, y2, ax, ay, collideConnected) → PrismaticJoint | (body1, body2, x1, y1, x2, y2, ax, ay, collideConnected, referenceAngle) → PrismaticJoint
love.physics.newPulleyJoint (body1, body2, gx1, gy1, gx2, gy2, x1, y1, x2, y2, ratio, collideConnected) → PulleyJoint
love.physics.newRectangleShape (width, height) → PolygonShape | (x, y, width, height, angle) → PolygonShape
love.physics.newRevoluteJoint (body1, body2, x, y, collideConnected) → RevoluteJoint | (body1, body2, x1, y1, x2, y2, collideConnected, referenceAngle) → RevoluteJoint
love.physics.newRopeJoint (body1, body2, x1, y1, x2, y2, maxLength, collideConnected) → RopeJoint
love.physics.newWeldJoint (body1, body2, x, y, collideConnected) → WeldJoint | (body1, body2, x1, y1, x2, y2, collideConnected) → WeldJoint | (body1, body2, x1, y1, x2, y2, collideConnected, referenceAngle) → WeldJoint
love.physics.newWheelJoint (body1, body2, x, y, ax, ay, collideConnected) → WheelJoint | (body1, body2, x1, y1, x2, y2, ax, ay, collideConnected) → WheelJoint
love.physics.newWorld (xg, yg, sleep) → World
love.physics.setMeter (scale)
Body:applyAngularImpulse (impulse)
Body:applyForce (fx, fy) | (fx, fy, x, y)
Body:applyLinearImpulse (ix, iy) | (ix, iy, x, y)
Body:applyTorque (torque)
Body:destroy ()
Body:getAngle () → number
Body:getAngularDamping () → number
Body:getAngularVelocity () → number
Body:getContacts () → table
Body:getFixtures () → table
Body:getGravityScale () → number
Body:getInertia () → number
Body:getJoints () → table
Body:getLinearDamping () → number
Body:getLinearVelocity () → number, number
Body:getLinearVelocityFromLocalPoint (x, y) → number, number
Body:getLinearVelocityFromWorldPoint (x, y) → number, number
Body:getLocalCenter () → number, number
Body:getLocalPoint (worldX, worldY) → number, number
Body:getLocalPoints (x1, y1, x2, y2, ...) → number, number, number, number, number
Body:getLocalVector (worldX, worldY) → number, number
Body:getMass () → number
Body:getMassData () → number, number, number, number
Body:getPosition () → number, number
Body:getTransform () → number, number, number
Body:getType () → BodyType
Body:getUserData () → any
Body:getWorld () → World
Body:getWorldCenter () → number, number
Body:getWorldPoint (localX, localY) → number, number
Body:getWorldPoints (x1, y1, x2, y2) → number, number, number, number
Body:getWorldVector (localX, localY) → number, number
Body:getX () → number
Body:getY () → number
Body:isActive () → boolean
Body:isAwake () → boolean
Body:isBullet () → boolean
Body:isDestroyed () → boolean
Body:isFixedRotation () → boolean
Body:isSleepingAllowed () → boolean
Body:isTouching (otherbody) → boolean
Body:resetMassData ()
Body:setActive (active)
Body:setAngle (angle)
Body:setAngularDamping (damping)
Body:setAngularVelocity (w)
Body:setAwake (awake)
Body:setBullet (status)
Body:setFixedRotation (isFixed)
Body:setGravityScale (scale)
Body:setInertia (inertia)
Body:setLinearDamping (ld)
Body:setLinearVelocity (x, y)
Body:setMass (mass)
Body:setMassData (x, y, mass, inertia)
Body:setPosition (x, y)
Body:setSleepingAllowed (allowed)
Body:setTransform (x, y, angle)
Body:setType (type)
Body:setUserData (value)
Body:setX (x)
Body:setY (y)
ChainShape:getChildEdge (index) → EdgeShape
ChainShape:getNextVertex () → number, number
ChainShape:getPoint (index) → number, number
ChainShape:getPoints () → number, number, number, number
ChainShape:getPreviousVertex () → number, number
ChainShape:getVertexCount () → number
ChainShape:setNextVertex (x, y)
ChainShape:setPreviousVertex (x, y)
CircleShape:getPoint () → number, number
CircleShape:getRadius () → number
CircleShape:setPoint (x, y)
CircleShape:setRadius (radius)
Contact:getChildren () → number, number
Contact:getFixtures () → Fixture, Fixture
Contact:getFriction () → number
Contact:getNormal () → number, number
Contact:getPositions () → number, number, number, number
Contact:getRestitution () → number
Contact:isEnabled () → boolean
Contact:isTouching () → boolean
Contact:resetFriction ()
Contact:resetRestitution ()
Contact:setEnabled (enabled)
Contact:setFriction (friction)
Contact:setRestitution (restitution)
DistanceJoint:getDampingRatio () → number
DistanceJoint:getFrequency () → number
DistanceJoint:getLength () → number
DistanceJoint:setDampingRatio (ratio)
DistanceJoint:setFrequency (Hz)
DistanceJoint:setLength (l)
EdgeShape:getNextVertex () → number, number
EdgeShape:getPoints () → number, number, number, number
EdgeShape:getPreviousVertex () → number, number
EdgeShape:setNextVertex (x, y)
EdgeShape:setPreviousVertex (x, y)
Fixture:destroy ()
Fixture:getBody () → Body
Fixture:getBoundingBox (index) → number, number, number, number
Fixture:getCategory () → number
Fixture:getDensity () → number
Fixture:getFilterData () → number, number, number
Fixture:getFriction () → number
Fixture:getGroupIndex () → number
Fixture:getMask () → number
Fixture:getMassData () → number, number, number, number
Fixture:getRestitution () → number
Fixture:getShape () → Shape
Fixture:getUserData () → any
Fixture:isDestroyed () → boolean
Fixture:isSensor () → boolean
Fixture:rayCast (x1, y1, x2, y2, maxFraction, childIndex) → number, number, number
Fixture:setCategory (...)
Fixture:setDensity (density)
Fixture:setFilterData (categories, mask, group)
Fixture:setFriction (friction)
Fixture:setGroupIndex (group)
Fixture:setMask (...)
Fixture:setRestitution (restitution)
Fixture:setSensor (sensor)
Fixture:setUserData (value)
Fixture:testPoint (x, y) → boolean
FrictionJoint:getMaxForce () → number
FrictionJoint:getMaxTorque () → number
FrictionJoint:setMaxForce (maxForce)
FrictionJoint:setMaxTorque (torque)
GearJoint:getJoints () → Joint, Joint
GearJoint:getRatio () → number
GearJoint:setRatio (ratio)
Joint:destroy ()
Joint:getAnchors () → number, number, number, number
Joint:getBodies () → Body, Body
Joint:getCollideConnected () → boolean
Joint:getReactionForce (x) → number, number
Joint:getReactionTorque (invdt) → number
Joint:getType () → JointType
Joint:getUserData () → any
Joint:isDestroyed () → boolean
Joint:setUserData (value)
MotorJoint:getAngularOffset () → number
MotorJoint:getLinearOffset () → number, number
MotorJoint:setAngularOffset (angleoffset)
MotorJoint:setLinearOffset (x, y)
MouseJoint:getDampingRatio () → number
MouseJoint:getFrequency () → number
MouseJoint:getMaxForce () → number
MouseJoint:getTarget () → number, number
MouseJoint:setDampingRatio (ratio)
MouseJoint:setFrequency (freq)
MouseJoint:setMaxForce (f)
MouseJoint:setTarget (x, y)
PolygonShape:getPoints () → number, number, number, number
PrismaticJoint:areLimitsEnabled () → boolean
PrismaticJoint:getAxis () → number, number
PrismaticJoint:getJointSpeed () → number
PrismaticJoint:getJointTranslation () → number
PrismaticJoint:getLimits () → number, number
PrismaticJoint:getLowerLimit () → number
PrismaticJoint:getMaxMotorForce () → number
PrismaticJoint:getMotorForce (invdt) → number
PrismaticJoint:getMotorSpeed () → number
PrismaticJoint:getReferenceAngle () → number
PrismaticJoint:getUpperLimit () → number
PrismaticJoint:isMotorEnabled () → boolean
PrismaticJoint:setLimits (lower, upper)
PrismaticJoint:setLimitsEnabled () → boolean
PrismaticJoint:setLowerLimit (lower)
PrismaticJoint:setMaxMotorForce (f)
PrismaticJoint:setMotorEnabled (enable)
PrismaticJoint:setMotorSpeed (s)
PrismaticJoint:setUpperLimit (upper)
PulleyJoint:getConstant () → number
PulleyJoint:getGroundAnchors () → number, number, number, number
PulleyJoint:getLengthA () → number
PulleyJoint:getLengthB () → number
PulleyJoint:getMaxLengths () → number, number
PulleyJoint:getRatio () → number
PulleyJoint:setConstant (length)
PulleyJoint:setMaxLengths (max1, max2)
PulleyJoint:setRatio (ratio)
RevoluteJoint:areLimitsEnabled () → boolean
RevoluteJoint:getJointAngle () → number
RevoluteJoint:getJointSpeed () → number
RevoluteJoint:getLimits () → number, number
RevoluteJoint:getLowerLimit () → number
RevoluteJoint:getMaxMotorTorque () → number
RevoluteJoint:getMotorSpeed () → number
RevoluteJoint:getMotorTorque () → number
RevoluteJoint:getReferenceAngle () → number
RevoluteJoint:getUpperLimit () → number
RevoluteJoint:hasLimitsEnabled () → boolean
RevoluteJoint:isMotorEnabled () → boolean
RevoluteJoint:setLimits (lower, upper)
RevoluteJoint:setLimitsEnabled (enable)
RevoluteJoint:setLowerLimit (lower)
RevoluteJoint:setMaxMotorTorque (f)
RevoluteJoint:setMotorEnabled (enable)
RevoluteJoint:setMotorSpeed (s)
RevoluteJoint:setUpperLimit (upper)
RopeJoint:getMaxLength () → number
RopeJoint:setMaxLength (maxLength)
Shape:computeAABB (tx, ty, tr, childIndex) → number, number, number, number
Shape:computeMass (density) → number, number, number, number
Shape:getChildCount () → number
Shape:getRadius () → number
Shape:getType () → ShapeType
Shape:rayCast (x1, y1, x2, y2, maxFraction, tx, ty, tr, childIndex) → number, number, number
Shape:testPoint (tx, ty, tr, x, y) → boolean
WeldJoint:getDampingRatio () → number
WeldJoint:getFrequency () → number
WeldJoint:getReferenceAngle () → number
WeldJoint:setDampingRatio (ratio)
WeldJoint:setFrequency (freq)
WheelJoint:getAxis () → number, number
WheelJoint:getJointSpeed () → number
WheelJoint:getJointTranslation () → number
WheelJoint:getMaxMotorTorque () → number
WheelJoint:getMotorSpeed () → number
WheelJoint:getMotorTorque (invdt) → number
WheelJoint:getSpringDampingRatio () → number
WheelJoint:getSpringFrequency () → number
WheelJoint:isMotorEnabled () → boolean
WheelJoint:setMaxMotorTorque (maxTorque)
WheelJoint:setMotorEnabled (enable)
WheelJoint:setMotorSpeed (speed)
WheelJoint:setSpringDampingRatio (ratio)
WheelJoint:setSpringFrequency (freq)
World:destroy ()
World:getBodies () → table
World:getBodyCount () → number
World:getCallbacks () → function, function, function, function
World:getContactCount () → number
World:getContactFilter () → function
World:getContacts () → table
World:getGravity () → number, number
World:getJointCount () → number
World:getJoints () → table
World:isDestroyed () → boolean
World:isLocked () → boolean
World:isSleepingAllowed () → boolean
World:queryBoundingBox (topLeftX, topLeftY, bottomRightX, bottomRightY, callback)
World:rayCast (x1, y1, x2, y2, callback)
World:setCallbacks (beginContact, endContact, preSolve, postSolve)
World:setContactFilter (filter)
World:setGravity (x, y)
World:setSleepingAllowed (allow)
World:translateOrigin (x, y)
World:update (dt, velocityiterations, positioniterations)
love.sound.newDecoder (file, buffer) → Decoder | (filename, buffer) → Decoder
love.sound.newSoundData (filename) → SoundData | (file) → SoundData | (decoder) → SoundData | (samples, rate, bits, channels) → SoundData
Decoder:clone () → Decoder
Decoder:decode () → SoundData
Decoder:getBitDepth () → number
Decoder:getChannelCount () → number
Decoder:getDuration () → number
Decoder:getSampleRate () → number
Decoder:seek (offset)
SoundData:getBitDepth () → number
SoundData:getChannelCount () → number
SoundData:getDuration () → number
SoundData:getSample (i) → number | (i, channel) → number
SoundData:getSampleCount () → number
SoundData:getSampleRate () → number
SoundData:setSample (i, sample) | (i, channel, sample)
love.system.getClipboardText () → string
love.system.getOS () → string
love.system.getPowerInfo () → PowerState, number, number
love.system.getProcessorCount () → number
love.system.hasBackgroundMusic () → boolean
love.system.openURL (url) → boolean
love.system.setClipboardText (text)
love.system.vibrate (seconds)
love.thread.getChannel (name) → Channel
love.thread.newChannel () → Channel
love.thread.newThread (filename) → Thread | (fileData) → Thread | (codestring) → Thread
Channel:clear ()
Channel:demand () → Variant | (timeout) → Variant
Channel:getCount () → number
Channel:hasRead (id) → boolean
Channel:peek () → Variant
Channel:performAtomic (func, ...) → any, any
Channel:pop () → Variant
Channel:push (value) → number
Channel:supply (value) → boolean | (value, timeout) → boolean
Thread:getError () → string
Thread:isRunning () → boolean
Thread:start () | (...)
Thread:wait ()
love.timer.getAverageDelta () → number
love.timer.getDelta () → number
love.timer.getFPS () → number
love.timer.getTime () → number
love.timer.sleep (s)
love.timer.step () → number
love.touch.getPosition (id) → number, number
love.touch.getPressure (id) → number
love.touch.getTouches () → table
love.video.newVideoStream (filename) → VideoStream | (file) → VideoStream
VideoStream:getFilename () → string
VideoStream:isPlaying () → boolean
VideoStream:pause ()
VideoStream:play ()
VideoStream:rewind ()
VideoStream:seek (offset)
VideoStream:tell () → number
love.window.close ()
love.window.fromPixels (pixelvalue) → number | (px, py) → number, number
love.window.getDPIScale () → number
love.window.getDesktopDimensions (displayindex) → number, number
love.window.getDisplayCount () → number
love.window.getDisplayName (displayindex) → string
love.window.getDisplayOrientation (displayindex) → DisplayOrientation
love.window.getFullscreen () → boolean, FullscreenType
love.window.getFullscreenModes (displayindex) → table
love.window.getIcon () → ImageData
love.window.getMode () → number, number, table
love.window.getPosition () → number, number, number
love.window.getSafeArea () → number, number, number, number
love.window.getTitle () → string
love.window.getVSync () → number
love.window.hasFocus () → boolean
love.window.hasMouseFocus () → boolean
love.window.isDisplaySleepEnabled () → boolean
love.window.isMaximized () → boolean
love.window.isMinimized () → boolean
love.window.isOpen () → boolean
love.window.isVisible () → boolean
love.window.maximize ()
love.window.minimize ()
love.window.requestAttention (continuous)
love.window.restore ()
love.window.setDisplaySleepEnabled (enable)
love.window.setFullscreen (fullscreen) → boolean | (fullscreen, fstype) → boolean
love.window.setIcon (imagedata) → boolean
love.window.setMode (width, height, flags) → boolean
love.window.setPosition (x, y, displayindex)
love.window.setTitle (title)
love.window.setVSync (vsync)
love.window.showMessageBox (title, message, type, attachtowindow) → boolean | (title, message, buttonlist, type, attachtowindow) → number
love.window.toPixels (value) → number | (x, y) → number, number
love.window.updateMode (width, height, settings) → boolean`
export const parameters: Record<string, [type: string, fallback?: string][][]> = {
  "love.isVersionCompatible": [[["string"]],[["number"],["number"],["number"]]],
  "love.setDeprecationOutput": [[["boolean"]]],
  "love.conf": [[["table"]]],
  "love.directorydropped": [[["string"]]],
  "love.displayrotated": [[["number"],["DisplayOrientation"]]],
  "love.errorhandler": [[["string"]]],
  "love.filedropped": [[["DroppedFile"]]],
  "love.focus": [[["boolean"]]],
  "love.gamepadaxis": [[["Joystick"],["GamepadAxis"],["number"]]],
  "love.gamepadpressed": [[["Joystick"],["GamepadButton"]]],
  "love.gamepadreleased": [[["Joystick"],["GamepadButton"]]],
  "love.joystickadded": [[["Joystick"]]],
  "love.joystickaxis": [[["Joystick"],["number"],["number"]]],
  "love.joystickhat": [[["Joystick"],["number"],["JoystickHat"]]],
  "love.joystickpressed": [[["Joystick"],["number"]]],
  "love.joystickreleased": [[["Joystick"],["number"]]],
  "love.joystickremoved": [[["Joystick"]]],
  "love.keypressed": [[["KeyConstant"],["Scancode"],["boolean"]],[["KeyConstant"],["boolean"]]],
  "love.keyreleased": [[["KeyConstant"],["Scancode"]]],
  "love.load": [[["table"],["table"]]],
  "love.mousefocus": [[["boolean"]]],
  "love.mousemoved": [[["number"],["number"],["number"],["number"],["boolean"]]],
  "love.mousepressed": [[["number"],["number"],["number"],["boolean"],["number"]]],
  "love.mousereleased": [[["number"],["number"],["number"],["boolean"],["number"]]],
  "love.resize": [[["number"],["number"]]],
  "love.textedited": [[["string"],["number"],["number"]]],
  "love.textinput": [[["string"]]],
  "love.threaderror": [[["Thread"],["string"]]],
  "love.touchmoved": [[["light userdata"],["number"],["number"],["number"],["number"],["number"]]],
  "love.touchpressed": [[["light userdata"],["number"],["number"],["number"],["number"],["number"]]],
  "love.touchreleased": [[["light userdata"],["number"],["number"],["number"],["number"],["number"]]],
  "love.update": [[["number"]]],
  "love.visible": [[["boolean"]]],
  "love.wheelmoved": [[["number"],["number"]]],
  "Object:typeOf": [[["string"]]],
  "love.audio.getEffect": [[["string"]]],
  "love.audio.newQueueableSource": [[["number"],["number"],["number"],["number","0"]]],
  "love.audio.newSource": [[["string"],["SourceType"]],[["File"],["SourceType"]],[["Decoder"],["SourceType"]],[["FileData"],["SourceType"]],[["SoundData"]]],
  "love.audio.pause": [[],[["Source"],["Source"]],[["table"]]],
  "love.audio.play": [[["Source"]],[["table"]],[["Source"],["Source"],["Source"]]],
  "love.audio.setDistanceModel": [[["DistanceModel"]]],
  "love.audio.setDopplerScale": [[["number"]]],
  "love.audio.setEffect": [[["string"],["table"]],[["string"],["boolean","true"]]],
  "love.audio.setMixWithSystem": [[["boolean"]]],
  "love.audio.setOrientation": [[["number"],["number"],["number"],["number"],["number"],["number"]]],
  "love.audio.setPosition": [[["number"],["number"],["number"]]],
  "love.audio.setVelocity": [[["number"],["number"],["number"]]],
  "love.audio.setVolume": [[["number"]]],
  "love.audio.stop": [[],[["Source"]],[["Source"],["Source"],["Source"]],[["table"]]],
  "RecordingDevice:start": [[["number"],["number","8000"],["number","16"],["number","1"]]],
  "Source:getDuration": [[["TimeUnit","'seconds'"]]],
  "Source:getEffect": [[["string"],["table","{}"]]],
  "Source:queue": [[["SoundData"]]],
  "Source:seek": [[["number"],["TimeUnit","'seconds'"]]],
  "Source:setAirAbsorption": [[["number"]]],
  "Source:setAttenuationDistances": [[["number"],["number"]]],
  "Source:setCone": [[["number"],["number"],["number","0"]]],
  "Source:setDirection": [[["number"],["number"],["number"]]],
  "Source:setEffect": [[["string"],["boolean","true"]],[["string"],["table"]]],
  "Source:setFilter": [[["table"]],[]],
  "Source:setLooping": [[["boolean"]]],
  "Source:setPitch": [[["number"]]],
  "Source:setPosition": [[["number"],["number"],["number"]]],
  "Source:setRelative": [[["boolean","false"]]],
  "Source:setRolloff": [[["number"]]],
  "Source:setVelocity": [[["number"],["number"],["number"]]],
  "Source:setVolume": [[["number"]]],
  "Source:setVolumeLimits": [[["number"],["number"]]],
  "Source:tell": [[["TimeUnit","'seconds'"]]],
  "love.data.compress": [[["ContainerType"],["CompressedDataFormat"],["string"],["number","-1"]],[["ContainerType"],["CompressedDataFormat"],["Data"],["number","-1"]]],
  "love.data.decode": [[["ContainerType"],["EncodeFormat"],["string"]],[["ContainerType"],["EncodeFormat"],["Data"]]],
  "love.data.decompress": [[["ContainerType"],["CompressedData"]],[["ContainerType"],["CompressedDataFormat"],["string"]],[["ContainerType"],["CompressedDataFormat"],["Data"]]],
  "love.data.encode": [[["ContainerType"],["EncodeFormat"],["string"],["number","0"]],[["ContainerType"],["EncodeFormat"],["Data"],["number","0"]]],
  "love.data.getPackedSize": [[["string"]]],
  "love.data.hash": [[["HashFunction"],["string"]],[["HashFunction"],["Data"]]],
  "love.data.newByteData": [[["string"]],[["Data"],["number","0"],["number","data:getSize()"]],[["number"]]],
  "love.data.newDataView": [[["Data"],["number"],["number"]]],
  "love.data.pack": [[["ContainerType"],["string"],["number or boolean or string"],["number or boolean or string"]]],
  "love.data.unpack": [[["string"],["string"],["number","1"]],[["string"],["Data"],["number","1"]]],
  "love.event.push": [[["Event"],["Variant","nil"],["Variant","nil"],["Variant","nil"],["Variant","nil"],["Variant","nil"],["Variant","nil"],["Variant","nil"]]],
  "love.event.quit": [[["number","0"]],[["string"]]],
  "love.filesystem.append": [[["string"],["string / Data"],["number","all"]]],
  "love.filesystem.createDirectory": [[["string"]]],
  "love.filesystem.getDirectoryItems": [[["string"]],[["string"],["function"]]],
  "love.filesystem.getInfo": [[["string"],["FileType","nil"]],[["string"],["table"]],[["string"],["FileType"],["table"]]],
  "love.filesystem.getRealDirectory": [[["string"]]],
  "love.filesystem.init": [[["string"]]],
  "love.filesystem.lines": [[["string"]]],
  "love.filesystem.load": [[["string"]]],
  "love.filesystem.mount": [[["string"],["string"],["boolean","false"]],[["FileData"],["string"],["boolean","false"]],[["Data"],["string"],["string"],["boolean","false"]]],
  "love.filesystem.newFile": [[["string"]],[["string"],["FileMode"]]],
  "love.filesystem.newFileData": [[["string"],["string"]],[["Data"],["string"]],[["string"]]],
  "love.filesystem.read": [[["string"],["number","all"]],[["ContainerType"],["string"],["number","all"]]],
  "love.filesystem.remove": [[["string"]]],
  "love.filesystem.setCRequirePath": [[["string"]]],
  "love.filesystem.setIdentity": [[["string"]]],
  "love.filesystem.setRequirePath": [[["string"]]],
  "love.filesystem.setSource": [[["string"]]],
  "love.filesystem.setSymlinksEnabled": [[["boolean"]]],
  "love.filesystem.unmount": [[["string"]]],
  "love.filesystem.write": [[["string"],["string / Data"],["number","all"]]],
  "File:open": [[["FileMode"]]],
  "File:read": [[["number","all"]],[["ContainerType"],["number","all"]]],
  "File:seek": [[["number"]]],
  "File:setBuffer": [[["BufferMode"],["number","0"]]],
  "File:write": [[["string / Data"],["number","all"]]],
  "love.font.newBMFontRasterizer": [[["ImageData"],["string"],["number","1"]],[["string"],["string"],["number","1"]]],
  "love.font.newGlyphData": [[["Rasterizer"],["number"]]],
  "love.font.newImageRasterizer": [[["ImageData"],["string"],["number","0"],["number","1"]]],
  "love.font.newRasterizer": [[["string"]],[["FileData"]],[["number","12"],["HintingMode","'normal'"],["number","love.window.getDPIScale()"]],[["string"],["number","12"],["HintingMode","'normal'"],["number","love.window.getDPIScale()"]],[["FileData"],["number","12"],["HintingMode","'normal'"],["number","love.window.getDPIScale()"]],[["ImageData"],["string"],["number","1"]],[["string"],["string"],["number","1"]]],
  "love.font.newTrueTypeRasterizer": [[["number","12"],["HintingMode","'normal'"],["number","love.window.getDPIScale()"]],[["string"],["number","12"],["HintingMode","'normal'"],["number","love.window.getDPIScale()"]],[["FileData"],["number","12"],["HintingMode","'normal'"],["number","love.window.getDPIScale()"]]],
  "Rasterizer:getGlyphData": [[["string"]],[["number"]]],
  "Rasterizer:hasGlyphs": [[["string or number"],["string or number"]]],
  "love.graphics.applyTransform": [[["Transform"]]],
  "love.graphics.arc": [[["DrawMode"],["number"],["number"],["number"],["number"],["number"],["number","10"]],[["DrawMode"],["ArcType"],["number"],["number"],["number"],["number"],["number"],["number","10"]]],
  "love.graphics.captureScreenshot": [[["string"]],[["function"]],[["Channel"]]],
  "love.graphics.circle": [[["DrawMode"],["number"],["number"],["number"]],[["DrawMode"],["number"],["number"],["number"],["number"]]],
  "love.graphics.clear": [[],[["number"],["number"],["number"],["number","1"],["boolean","true"],["boolean","true"]],[["table"],["table"],["boolean","true"],["boolean","true"]],[["boolean"],["boolean"],["boolean"]]],
  "love.graphics.discard": [[["boolean","true"],["boolean","true"]],[["table"],["boolean","true"]]],
  "love.graphics.draw": [[["Drawable"],["number","0"],["number","0"],["number","0"],["number","1"],["number","sx"],["number","0"],["number","0"],["number","0"],["number","0"]],[["Texture"],["Quad"],["number"],["number"],["number","0"],["number","1"],["number","sx"],["number","0"],["number","0"],["number","0"],["number","0"]],[["Drawable"],["Transform"]],[["Texture"],["Quad"],["Transform"]]],
  "love.graphics.drawInstanced": [[["Mesh"],["number"],["number","0"],["number","0"],["number","0"],["number","1"],["number","sx"],["number","0"],["number","0"],["number","0"],["number","0"]],[["Mesh"],["number"],["Transform"]]],
  "love.graphics.drawLayer": [[["Texture"],["number"],["number","0"],["number","0"],["number","0"],["number","1"],["number","sx"],["number","0"],["number","0"],["number","0"],["number","0"]],[["Texture"],["number"],["Quad"],["number","0"],["number","0"],["number","0"],["number","1"],["number","sx"],["number","0"],["number","0"],["number","0"],["number","0"]],[["Texture"],["number"],["Transform"]],[["Texture"],["number"],["Quad"],["Transform"]]],
  "love.graphics.ellipse": [[["DrawMode"],["number"],["number"],["number"],["number"]],[["DrawMode"],["number"],["number"],["number"],["number"],["number"]]],
  "love.graphics.getCanvasFormats": [[],[["boolean"]]],
  "love.graphics.getStats": [[],[["table"]]],
  "love.graphics.intersectScissor": [[["number"],["number"],["number"],["number"]]],
  "love.graphics.inverseTransformPoint": [[["number"],["number"]]],
  "love.graphics.line": [[["number"],["number"],["number"],["number"],["number"]],[["table"]]],
  "love.graphics.newArrayImage": [[["table"],["table","nil"]]],
  "love.graphics.newCanvas": [[],[["number"],["number"]],[["number"],["number"],["table","nil"]],[["number"],["number"],["number"],["table","nil"]]],
  "love.graphics.newCubeImage": [[["string"],["table","nil"]],[["table"],["table","nil"]]],
  "love.graphics.newFont": [[["string"]],[["string"],["number"],["HintingMode","'normal'"],["number","love.graphics.getDPIScale()"]],[["string"],["string"]],[["number","12"],["HintingMode","'normal'"],["number","love.graphics.getDPIScale()"]]],
  "love.graphics.newImage": [[["string"],["table","nil"]],[["FileData"],["table","nil"]],[["ImageData"],["table","nil"]],[["CompressedImageData"],["table","nil"]]],
  "love.graphics.newImageFont": [[["string"],["string"],["number","0"]],[["ImageData"],["string"],["number","0"]]],
  "love.graphics.newMesh": [[["table"],["MeshDrawMode","'fan'"],["SpriteBatchUsage","'dynamic'"]],[["number"],["MeshDrawMode","'fan'"],["SpriteBatchUsage","'dynamic'"]],[["table"],["table"],["MeshDrawMode","'fan'"],["SpriteBatchUsage","'dynamic'"]],[["table"],["number"],["MeshDrawMode","'fan'"],["SpriteBatchUsage","'dynamic'"]],[["number"],["Texture","nil"],["MeshDrawMode","'fan'"]]],
  "love.graphics.newParticleSystem": [[["Image"],["number","1000"]],[["Texture"],["number","1000"]]],
  "love.graphics.newQuad": [[["number"],["number"],["number"],["number"],["number"],["number"]],[["number"],["number"],["number"],["number"],["Texture"]]],
  "love.graphics.newShader": [[["string"]],[["string"],["string"]]],
  "love.graphics.newSpriteBatch": [[["Image"],["number","1000"]],[["Image"],["number","1000"],["SpriteBatchUsage","'dynamic'"]],[["Texture"],["number","1000"],["SpriteBatchUsage","'dynamic'"]]],
  "love.graphics.newText": [[["Font"],["string","nil"]],[["Font"],["table"]]],
  "love.graphics.newVideo": [[["string"]],[["VideoStream"]],[["string"],["table","nil"]],[["string"],["boolean","nil"]],[["VideoStream"],["boolean","nil"]]],
  "love.graphics.newVolumeImage": [[["table"],["table","nil"]]],
  "love.graphics.points": [[["number"],["number"],["number"]],[["table"]]],
  "love.graphics.polygon": [[["DrawMode"],["number"]],[["DrawMode"],["table"]]],
  "love.graphics.print": [[["string"],["number","0"],["number","0"],["number","0"],["number","1"],["number","sx"],["number","0"],["number","0"],["number","0"],["number","0"]],[["table"],["number","0"],["number","0"],["number","0"],["number","1"],["number","sx"],["number","0"],["number","0"],["number","0"],["number","0"]],[["string"],["Transform"]],[["table"],["Transform"]],[["string"],["Font"],["Transform"]],[["table"],["Font"],["Transform"]]],
  "love.graphics.printf": [[["string"],["number"],["number"],["number"],["AlignMode","'left'"],["number","0"],["number","1"],["number","sx"],["number","0"],["number","0"],["number","0"],["number","0"]],[["string"],["Font"],["number"],["number"],["number"],["AlignMode","'left'"],["number","0"],["number","1"],["number","sx"],["number","0"],["number","0"],["number","0"],["number","0"]],[["string"],["Transform"],["number"],["AlignMode","'left'"]],[["string"],["Font"],["Transform"],["number"],["AlignMode","'left'"]],[["table"],["number"],["number"],["number"],["AlignMode"],["number","0"],["number","1"],["number","sx"],["number","0"],["number","0"],["number","0"],["number","0"]],[["table"],["Font"],["number"],["number"],["number"],["AlignMode","'left'"],["number","0"],["number","1"],["number","sx"],["number","0"],["number","0"],["number","0"],["number","0"]],[["table"],["Transform"],["number"],["AlignMode","'left'"]],[["table"],["Font"],["Transform"],["number"],["AlignMode","'left'"]]],
  "love.graphics.push": [[],[["StackType"]]],
  "love.graphics.rectangle": [[["DrawMode"],["number"],["number"],["number"],["number"]],[["DrawMode"],["number"],["number"],["number"],["number"],["number"],["number","rx"],["number","nil"]]],
  "love.graphics.replaceTransform": [[["Transform"]]],
  "love.graphics.rotate": [[["number"]]],
  "love.graphics.scale": [[["number"],["number","sx"]]],
  "love.graphics.setBackgroundColor": [[["number"],["number"],["number"],["number","1"]],[["table"]]],
  "love.graphics.setBlendMode": [[["BlendMode"]],[["BlendMode"],["BlendAlphaMode","'alphamultiply'"]]],
  "love.graphics.setCanvas": [[["Canvas"],["number","1"]],[],[["Canvas"],["Canvas"],["Canvas"]],[["Canvas"],["number"],["number","1"]],[["table"]]],
  "love.graphics.setColor": [[["number"],["number"],["number"],["number","1"]],[["table"]]],
  "love.graphics.setColorMask": [[["boolean"],["boolean"],["boolean"],["boolean"]],[]],
  "love.graphics.setDefaultFilter": [[["FilterMode"],["FilterMode","min"],["number","1"]]],
  "love.graphics.setDepthMode": [[["CompareMode"],["boolean"]],[]],
  "love.graphics.setFont": [[["Font"]]],
  "love.graphics.setFrontFaceWinding": [[["VertexWinding"]]],
  "love.graphics.setLineJoin": [[["LineJoin"]]],
  "love.graphics.setLineStyle": [[["LineStyle"]]],
  "love.graphics.setLineWidth": [[["number"]]],
  "love.graphics.setMeshCullMode": [[["CullMode"]]],
  "love.graphics.setNewFont": [[["number","12"]],[["string"],["number","12"]],[["File"],["number","12"]],[["Data"],["number","12"]],[["Rasterizer"]]],
  "love.graphics.setPointSize": [[["number"]]],
  "love.graphics.setScissor": [[["number"],["number"],["number"],["number"]],[]],
  "love.graphics.setShader": [[["Shader"]],[]],
  "love.graphics.setStencilTest": [[["CompareMode"],["number"]],[]],
  "love.graphics.setWireframe": [[["boolean"]]],
  "love.graphics.shear": [[["number"],["number"]]],
  "love.graphics.stencil": [[["function"],["StencilAction","'replace'"],["number","1"],["boolean","false"]]],
  "love.graphics.transformPoint": [[["number"],["number"]]],
  "love.graphics.translate": [[["number"],["number"]]],
  "love.graphics.validateShader": [[["boolean"],["string"]],[["boolean"],["string"],["string"]]],
  "Canvas:newImageData": [[],[["number"],["number","1"],["number"],["number"],["number"],["number"]]],
  "Canvas:renderTo": [[["function"],["any"]]],
  "Font:getKerning": [[["string"],["string"]],[["number"],["number"]]],
  "Font:getWidth": [[["string"]]],
  "Font:getWrap": [[["string"],["number"]],[["table"],["number"]]],
  "Font:hasGlyphs": [[["string"]],[["string"],["string"]],[["number"],["number"]]],
  "Font:setFallbacks": [[["Font"],["Font"]]],
  "Font:setFilter": [[["FilterMode"],["FilterMode"],["number","1"]]],
  "Font:setLineHeight": [[["number"]]],
  "Image:replacePixels": [[["ImageData"],["number","1"],["number","1"],["number","0"],["number","0"],["boolean","false"]]],
  "Mesh:attachAttribute": [[["string"],["Mesh"]],[["string"],["Mesh"],["VertexAttributeStep","'pervertex'"],["string","name"]]],
  "Mesh:detachAttribute": [[["string"]]],
  "Mesh:getVertex": [[["number"]],[["number"]]],
  "Mesh:getVertexAttribute": [[["number"],["number"]]],
  "Mesh:isAttributeEnabled": [[["string"]]],
  "Mesh:setAttributeEnabled": [[["string"],["boolean"]]],
  "Mesh:setDrawMode": [[["MeshDrawMode"]]],
  "Mesh:setDrawRange": [[["number"],["number"]],[]],
  "Mesh:setTexture": [[["Texture"]],[]],
  "Mesh:setVertex": [[["number"],["number"],["number"]],[["number"],["table"]],[["number"],["number"],["number"],["number"],["number"],["number","1"],["number","1"],["number","1"],["number","1"]]],
  "Mesh:setVertexAttribute": [[["number"],["number"],["number"],["number"],["number"]]],
  "Mesh:setVertexMap": [[["table"]],[["number"],["number"],["number"]],[["Data"],["IndexDataType"]]],
  "Mesh:setVertices": [[["table"],["number","1"],["number","all"]],[["Data"],["number","1"]],[["table"]]],
  "ParticleSystem:emit": [[["number"]]],
  "ParticleSystem:moveTo": [[["number"],["number"]]],
  "ParticleSystem:setBufferSize": [[["number"]]],
  "ParticleSystem:setColors": [[["number"],["number"],["number"],["number","1"],["number"]],[["table"],["table"]]],
  "ParticleSystem:setDirection": [[["number"]]],
  "ParticleSystem:setEmissionArea": [[["AreaSpreadDistribution"],["number"],["number"],["number","0"],["boolean","false"]]],
  "ParticleSystem:setEmissionRate": [[["number"]]],
  "ParticleSystem:setEmitterLifetime": [[["number"]]],
  "ParticleSystem:setInsertMode": [[["ParticleInsertMode"]]],
  "ParticleSystem:setLinearAcceleration": [[["number"],["number"],["number","xmin"],["number","ymin"]]],
  "ParticleSystem:setLinearDamping": [[["number"],["number","min"]]],
  "ParticleSystem:setOffset": [[["number"],["number"]]],
  "ParticleSystem:setParticleLifetime": [[["number"],["number","min"]]],
  "ParticleSystem:setPosition": [[["number"],["number"]]],
  "ParticleSystem:setQuads": [[["Quad"],["Quad"]],[["table"]]],
  "ParticleSystem:setRadialAcceleration": [[["number"],["number","min"]]],
  "ParticleSystem:setRelativeRotation": [[["boolean"]]],
  "ParticleSystem:setRotation": [[["number"],["number","min"]]],
  "ParticleSystem:setSizeVariation": [[["number"]]],
  "ParticleSystem:setSizes": [[["number"],["number","nil"],["number","nil"]]],
  "ParticleSystem:setSpeed": [[["number"],["number","min"]]],
  "ParticleSystem:setSpin": [[["number"],["number","min"]]],
  "ParticleSystem:setSpinVariation": [[["number"]]],
  "ParticleSystem:setSpread": [[["number"]]],
  "ParticleSystem:setTangentialAcceleration": [[["number"],["number","min"]]],
  "ParticleSystem:setTexture": [[["Texture"]]],
  "ParticleSystem:update": [[["number"]]],
  "Quad:setViewport": [[["number"],["number"],["number"],["number"],["number","nil"],["number","nil"]]],
  "Shader:hasUniform": [[["string"]]],
  "Shader:send": [[["string"],["number"],["number"]],[["string"],["table"],["table"]],[["string"],["table"],["table"]],[["string"],["Texture"]],[["string"],["boolean"],["boolean"]],[["string"],["MatrixLayout"],["table"],["table"]],[["string"],["Data"],["number","0"],["number","all"]],[["string"],["Data"],["MatrixLayout"],["number","0"],["number","all"]],[["string"],["MatrixLayout"],["Data"],["number","0"],["number","all"]]],
  "Shader:sendColor": [[["string"],["table"],["table"]]],
  "SpriteBatch:add": [[["number"],["number"],["number","0"],["number","1"],["number","sx"],["number","0"],["number","0"],["number","0"],["number","0"]],[["Quad"],["number"],["number"],["number","0"],["number","1"],["number","sx"],["number","0"],["number","0"],["number","0"],["number","0"]]],
  "SpriteBatch:addLayer": [[["number"],["number","0"],["number","0"],["number","0"],["number","1"],["number","sx"],["number","0"],["number","0"],["number","0"],["number","0"]],[["number"],["Quad"],["number","0"],["number","0"],["number","0"],["number","1"],["number","sx"],["number","0"],["number","0"],["number","0"],["number","0"]],[["number"],["Transform"]],[["number"],["Quad"],["Transform"]]],
  "SpriteBatch:attachAttribute": [[["string"],["Mesh"]]],
  "SpriteBatch:set": [[["number"],["number"],["number"],["number","0"],["number","1"],["number","sx"],["number","0"],["number","0"],["number","0"],["number","0"]],[["number"],["Quad"],["number"],["number"],["number","0"],["number","1"],["number","sx"],["number","0"],["number","0"],["number","0"],["number","0"]]],
  "SpriteBatch:setColor": [[["number"],["number"],["number"],["number","1"]],[]],
  "SpriteBatch:setDrawRange": [[["number"],["number"]],[]],
  "SpriteBatch:setLayer": [[["number"],["number"],["number","0"],["number","0"],["number","0"],["number","1"],["number","sx"],["number","0"],["number","0"],["number","0"],["number","0"]],[["number"],["number"],["Quad"],["number","0"],["number","0"],["number","0"],["number","1"],["number","sx"],["number","0"],["number","0"],["number","0"],["number","0"]],[["number"],["number"],["Transform"]],[["number"],["number"],["Quad"],["Transform"]]],
  "SpriteBatch:setTexture": [[["Texture"]]],
  "Text:add": [[["string"],["number","0"],["number","0"],["number","0"],["number","1"],["number","sx"],["number","0"],["number","0"],["number","0"],["number","0"]],[["table"],["number","0"],["number","0"],["number","0"],["number","1"],["number","sx"],["number","0"],["number","0"],["number","0"],["number","0"]]],
  "Text:addf": [[["string"],["number"],["AlignMode"],["number"],["number"],["number","0"],["number","1"],["number","sx"],["number","0"],["number","0"],["number","0"],["number","0"]],[["table"],["number"],["AlignMode"],["number"],["number"],["number","0"],["number","1"],["number","sx"],["number","0"],["number","0"],["number","0"],["number","0"]]],
  "Text:getDimensions": [[],[["number"]]],
  "Text:getHeight": [[],[["number"]]],
  "Text:getWidth": [[],[["number"]]],
  "Text:set": [[["string"]],[["table"]]],
  "Text:setFont": [[["Font"]]],
  "Text:setf": [[["string"],["number"],["AlignMode"]],[["table"],["number"],["AlignMode"]]],
  "Texture:setDepthSampleMode": [[["CompareMode"]]],
  "Texture:setFilter": [[["FilterMode"],["FilterMode","min"],["number","1"]]],
  "Texture:setMipmapFilter": [[["FilterMode"],["number","0"]],[]],
  "Texture:setWrap": [[["WrapMode"],["WrapMode","horiz"],["WrapMode","horiz"]]],
  "Video:seek": [[["number"]]],
  "Video:setFilter": [[["FilterMode"],["FilterMode"],["number","1"]]],
  "Video:setSource": [[["Source","nil"]]],
  "love.image.isCompressed": [[["string"]],[["FileData"]]],
  "love.image.newCompressedData": [[["string"]],[["FileData"]]],
  "love.image.newImageData": [[["number"],["number"]],[["number"],["number"],["PixelFormat","'rgba8'"],["string","nil"]],[["number"],["number"],["string"]],[["string"]],[["FileData"]]],
  "CompressedImageData:getDimensions": [[],[["number"]]],
  "CompressedImageData:getHeight": [[],[["number"]]],
  "CompressedImageData:getWidth": [[],[["number"]]],
  "ImageData:encode": [[["ImageFormat"],["string","nil"]],[["string"]],[["string"],["ImageFormat"]]],
  "ImageData:getPixel": [[["number"],["number"]]],
  "ImageData:mapPixel": [[["function"],["number","0"],["number","0"],["number","ImageData:getWidth()"],["number","ImageData:getHeight()"]]],
  "ImageData:paste": [[["ImageData"],["number"],["number"],["number"],["number"],["number"],["number"]]],
  "ImageData:setPixel": [[["number"],["number"],["number"],["number"],["number"],["number"]],[["number"],["number"],["table"]]],
  "love.joystick.getGamepadMappingString": [[["string"]]],
  "love.joystick.loadGamepadMappings": [[["string"]],[["string"]]],
  "love.joystick.saveGamepadMappings": [[["string"]],[]],
  "love.joystick.setGamepadMapping": [[["string"],["GamepadButton"],["JoystickInputType"],["number"],["JoystickHat","nil"]],[["string"],["GamepadAxis"],["JoystickInputType"],["number"],["JoystickHat","nil"]]],
  "Joystick:getAxis": [[["number"]]],
  "Joystick:getGamepadAxis": [[["GamepadAxis"]]],
  "Joystick:getGamepadMapping": [[["GamepadAxis"]],[["GamepadButton"]]],
  "Joystick:getHat": [[["number"]]],
  "Joystick:isDown": [[["number"]]],
  "Joystick:isGamepadDown": [[["GamepadButton"]]],
  "Joystick:setVibration": [[["number"],["number"]],[],[["number"],["number"],["number","-1"]]],
  "love.keyboard.getKeyFromScancode": [[["Scancode"]]],
  "love.keyboard.getScancodeFromKey": [[["KeyConstant"]]],
  "love.keyboard.isDown": [[["KeyConstant"]],[["KeyConstant"],["KeyConstant"]],[["table"]]],
  "love.keyboard.isScancodeDown": [[["Scancode"],["Scancode"]]],
  "love.keyboard.setKeyRepeat": [[["boolean"]]],
  "love.keyboard.setTextInput": [[["boolean"]],[["boolean"],["number"],["number"],["number"],["number"]]],
  "love.math.colorFromBytes": [[["number"],["number"],["number"],["number","nil"]]],
  "love.math.colorToBytes": [[["number"],["number"],["number"],["number","nil"]]],
  "love.math.gammaToLinear": [[["number"],["number"],["number"]],[["table"]],[["number"]]],
  "love.math.isConvex": [[["table"]],[["number"],["number"],["number"],["number"],["number"]]],
  "love.math.linearToGamma": [[["number"],["number"],["number"]],[["table"]],[["number"]]],
  "love.math.newBezierCurve": [[["table"]],[["number"],["number"],["number"],["number"],["number"]]],
  "love.math.newRandomGenerator": [[],[["number"]],[["number"],["number"]]],
  "love.math.newTransform": [[],[["number"],["number"],["number","0"],["number","1"],["number","sx"],["number","0"],["number","0"],["number","0"],["number","0"]]],
  "love.math.noise": [[["number"]],[["number"],["number"]],[["number"],["number"],["number"]],[["number"],["number"],["number"],["number"]]],
  "love.math.random": [[],[["number"]],[["number"],["number"]]],
  "love.math.randomNormal": [[["number","1"],["number","0"]]],
  "love.math.setRandomSeed": [[["number"]],[["number"],["number"]]],
  "love.math.setRandomState": [[["string"]]],
  "love.math.triangulate": [[["table"]],[["number"],["number"],["number"],["number"],["number"],["number"]]],
  "BezierCurve:evaluate": [[["number"]]],
  "BezierCurve:getControlPoint": [[["number"]]],
  "BezierCurve:getSegment": [[["number"],["number"]]],
  "BezierCurve:insertControlPoint": [[["number"],["number"],["number","-1"]]],
  "BezierCurve:removeControlPoint": [[["number"]]],
  "BezierCurve:render": [[["number","5"]]],
  "BezierCurve:renderSegment": [[["number"],["number"],["number","5"]]],
  "BezierCurve:rotate": [[["number"],["number","0"],["number","0"]]],
  "BezierCurve:scale": [[["number"],["number","0"],["number","0"]]],
  "BezierCurve:setControlPoint": [[["number"],["number"],["number"]]],
  "BezierCurve:translate": [[["number"],["number"]]],
  "RandomGenerator:random": [[],[["number"]],[["number"],["number"]]],
  "RandomGenerator:randomNormal": [[["number","1"],["number","0"]]],
  "RandomGenerator:setSeed": [[["number"]],[["number"],["number"]]],
  "RandomGenerator:setState": [[["string"]]],
  "Transform:apply": [[["Transform"]]],
  "Transform:inverseTransformPoint": [[["number"],["number"]]],
  "Transform:rotate": [[["number"]]],
  "Transform:scale": [[["number"],["number","sx"]]],
  "Transform:setMatrix": [[["number"],["number"],["number"],["number"],["number"],["number"],["number"],["number"],["number"],["number"],["number"],["number"],["number"],["number"],["number"],["number"]],[["MatrixLayout"],["number"],["number"],["number"],["number"],["number"],["number"],["number"],["number"],["number"],["number"],["number"],["number"],["number"],["number"],["number"],["number"]],[["MatrixLayout"],["table"]]],
  "Transform:setTransformation": [[["number"],["number"],["number","0"],["number","1"],["number","sx"],["number","0"],["number","0"],["number","0"],["number","0"]]],
  "Transform:shear": [[["number"],["number"]]],
  "Transform:transformPoint": [[["number"],["number"]]],
  "Transform:translate": [[["number"],["number"]]],
  "love.mouse.getSystemCursor": [[["CursorType"]]],
  "love.mouse.isDown": [[["number"],["number"]]],
  "love.mouse.newCursor": [[["ImageData"],["number","0"],["number","0"]],[["string"],["number","0"],["number","0"]],[["FileData"],["number","0"],["number","0"]]],
  "love.mouse.setCursor": [[["Cursor"]],[]],
  "love.mouse.setGrabbed": [[["boolean"]]],
  "love.mouse.setPosition": [[["number"],["number"]]],
  "love.mouse.setRelativeMode": [[["boolean"]]],
  "love.mouse.setVisible": [[["boolean"]]],
  "love.mouse.setX": [[["number"]]],
  "love.mouse.setY": [[["number"]]],
  "love.physics.getDistance": [[["Fixture"],["Fixture"]]],
  "love.physics.newBody": [[["World"],["number","0"],["number","0"],["BodyType","'static'"]]],
  "love.physics.newChainShape": [[["boolean"],["number"],["number"],["number"],["number"],["number"]],[["boolean"],["table"]]],
  "love.physics.newCircleShape": [[["number"]],[["number"],["number"],["number"]]],
  "love.physics.newDistanceJoint": [[["Body"],["Body"],["number"],["number"],["number"],["number"],["boolean","false"]]],
  "love.physics.newEdgeShape": [[["number"],["number"],["number"],["number"]]],
  "love.physics.newFixture": [[["Body"],["Shape"],["number","1"]]],
  "love.physics.newFrictionJoint": [[["Body"],["Body"],["number"],["number"],["boolean","false"]],[["Body"],["Body"],["number"],["number"],["number"],["number"],["boolean","false"]]],
  "love.physics.newGearJoint": [[["Joint"],["Joint"],["number","1"],["boolean","false"]]],
  "love.physics.newMotorJoint": [[["Body"],["Body"],["number","0.3"]],[["Body"],["Body"],["number","0.3"],["boolean","false"]]],
  "love.physics.newMouseJoint": [[["Body"],["number"],["number"]]],
  "love.physics.newPolygonShape": [[["number"],["number"],["number"],["number"],["number"],["number"],["number"]],[["table"]]],
  "love.physics.newPrismaticJoint": [[["Body"],["Body"],["number"],["number"],["number"],["number"],["boolean","false"]],[["Body"],["Body"],["number"],["number"],["number"],["number"],["number"],["number"],["boolean","false"]],[["Body"],["Body"],["number"],["number"],["number"],["number"],["number"],["number"],["boolean","false"],["number","0"]]],
  "love.physics.newPulleyJoint": [[["Body"],["Body"],["number"],["number"],["number"],["number"],["number"],["number"],["number"],["number"],["number","1"],["boolean","true"]]],
  "love.physics.newRectangleShape": [[["number"],["number"]],[["number"],["number"],["number"],["number"],["number","0"]]],
  "love.physics.newRevoluteJoint": [[["Body"],["Body"],["number"],["number"],["boolean","false"]],[["Body"],["Body"],["number"],["number"],["number"],["number"],["boolean","false"],["number","0"]]],
  "love.physics.newRopeJoint": [[["Body"],["Body"],["number"],["number"],["number"],["number"],["number"],["boolean","false"]]],
  "love.physics.newWeldJoint": [[["Body"],["Body"],["number"],["number"],["boolean","false"]],[["Body"],["Body"],["number"],["number"],["number"],["number"],["boolean","false"]],[["Body"],["Body"],["number"],["number"],["number"],["number"],["boolean","false"],["number","0"]]],
  "love.physics.newWheelJoint": [[["Body"],["Body"],["number"],["number"],["number"],["number"],["boolean","false"]],[["Body"],["Body"],["number"],["number"],["number"],["number"],["number"],["number"],["boolean","false"]]],
  "love.physics.newWorld": [[["number","0"],["number","0"],["boolean","true"]]],
  "love.physics.setMeter": [[["number"]]],
  "Body:applyAngularImpulse": [[["number"]]],
  "Body:applyForce": [[["number"],["number"]],[["number"],["number"],["number"],["number"]]],
  "Body:applyLinearImpulse": [[["number"],["number"]],[["number"],["number"],["number"],["number"]]],
  "Body:applyTorque": [[["number"]]],
  "Body:getLinearVelocityFromLocalPoint": [[["number"],["number"]]],
  "Body:getLinearVelocityFromWorldPoint": [[["number"],["number"]]],
  "Body:getLocalPoint": [[["number"],["number"]]],
  "Body:getLocalPoints": [[["number"],["number"],["number"],["number"],["number"]]],
  "Body:getLocalVector": [[["number"],["number"]]],
  "Body:getWorldPoint": [[["number"],["number"]]],
  "Body:getWorldPoints": [[["number"],["number"],["number"],["number"]]],
  "Body:getWorldVector": [[["number"],["number"]]],
  "Body:isTouching": [[["Body"]]],
  "Body:setActive": [[["boolean"]]],
  "Body:setAngle": [[["number"]]],
  "Body:setAngularDamping": [[["number"]]],
  "Body:setAngularVelocity": [[["number"]]],
  "Body:setAwake": [[["boolean"]]],
  "Body:setBullet": [[["boolean"]]],
  "Body:setFixedRotation": [[["boolean"]]],
  "Body:setGravityScale": [[["number"]]],
  "Body:setInertia": [[["number"]]],
  "Body:setLinearDamping": [[["number"]]],
  "Body:setLinearVelocity": [[["number"],["number"]]],
  "Body:setMass": [[["number"]]],
  "Body:setMassData": [[["number"],["number"],["number"],["number"]]],
  "Body:setPosition": [[["number"],["number"]]],
  "Body:setSleepingAllowed": [[["boolean"]]],
  "Body:setTransform": [[["number"],["number"],["number"]]],
  "Body:setType": [[["BodyType"]]],
  "Body:setUserData": [[["any"]]],
  "Body:setX": [[["number"]]],
  "Body:setY": [[["number"]]],
  "ChainShape:getChildEdge": [[["number"]]],
  "ChainShape:getPoint": [[["number"]]],
  "ChainShape:setNextVertex": [[["number"],["number"]]],
  "ChainShape:setPreviousVertex": [[["number"],["number"]]],
  "CircleShape:setPoint": [[["number"],["number"]]],
  "CircleShape:setRadius": [[["number"]]],
  "Contact:setEnabled": [[["boolean"]]],
  "Contact:setFriction": [[["number"]]],
  "Contact:setRestitution": [[["number"]]],
  "DistanceJoint:setDampingRatio": [[["number"]]],
  "DistanceJoint:setFrequency": [[["number"]]],
  "DistanceJoint:setLength": [[["number"]]],
  "EdgeShape:setNextVertex": [[["number"],["number"]]],
  "EdgeShape:setPreviousVertex": [[["number"],["number"]]],
  "Fixture:getBoundingBox": [[["number","1"]]],
  "Fixture:rayCast": [[["number"],["number"],["number"],["number"],["number"],["number","1"]]],
  "Fixture:setCategory": [[["number"]]],
  "Fixture:setDensity": [[["number"]]],
  "Fixture:setFilterData": [[["number"],["number"],["number"]]],
  "Fixture:setFriction": [[["number"]]],
  "Fixture:setGroupIndex": [[["number"]]],
  "Fixture:setMask": [[["number"]]],
  "Fixture:setRestitution": [[["number"]]],
  "Fixture:setSensor": [[["boolean"]]],
  "Fixture:setUserData": [[["any"]]],
  "Fixture:testPoint": [[["number"],["number"]]],
  "FrictionJoint:setMaxForce": [[["number"]]],
  "FrictionJoint:setMaxTorque": [[["number"]]],
  "GearJoint:setRatio": [[["number"]]],
  "Joint:getReactionForce": [[["number"]]],
  "Joint:getReactionTorque": [[["number"]]],
  "Joint:setUserData": [[["any"]]],
  "MotorJoint:setAngularOffset": [[["number"]]],
  "MotorJoint:setLinearOffset": [[["number"],["number"]]],
  "MouseJoint:setDampingRatio": [[["number"]]],
  "MouseJoint:setFrequency": [[["number"]]],
  "MouseJoint:setMaxForce": [[["number"]]],
  "MouseJoint:setTarget": [[["number"],["number"]]],
  "PrismaticJoint:getMotorForce": [[["number"]]],
  "PrismaticJoint:setLimits": [[["number"],["number"]]],
  "PrismaticJoint:setLowerLimit": [[["number"]]],
  "PrismaticJoint:setMaxMotorForce": [[["number"]]],
  "PrismaticJoint:setMotorEnabled": [[["boolean"]]],
  "PrismaticJoint:setMotorSpeed": [[["number"]]],
  "PrismaticJoint:setUpperLimit": [[["number"]]],
  "PulleyJoint:setConstant": [[["number"]]],
  "PulleyJoint:setMaxLengths": [[["number"],["number"]]],
  "PulleyJoint:setRatio": [[["number"]]],
  "RevoluteJoint:setLimits": [[["number"],["number"]]],
  "RevoluteJoint:setLimitsEnabled": [[["boolean"]]],
  "RevoluteJoint:setLowerLimit": [[["number"]]],
  "RevoluteJoint:setMaxMotorTorque": [[["number"]]],
  "RevoluteJoint:setMotorEnabled": [[["boolean"]]],
  "RevoluteJoint:setMotorSpeed": [[["number"]]],
  "RevoluteJoint:setUpperLimit": [[["number"]]],
  "RopeJoint:setMaxLength": [[["number"]]],
  "Shape:computeAABB": [[["number"],["number"],["number"],["number","1"]]],
  "Shape:computeMass": [[["number"]]],
  "Shape:rayCast": [[["number"],["number"],["number"],["number"],["number"],["number"],["number"],["number"],["number","1"]]],
  "Shape:testPoint": [[["number"],["number"],["number"],["number"],["number"]]],
  "WeldJoint:setDampingRatio": [[["number"]]],
  "WeldJoint:setFrequency": [[["number"]]],
  "WheelJoint:getMotorTorque": [[["number"]]],
  "WheelJoint:setMaxMotorTorque": [[["number"]]],
  "WheelJoint:setMotorEnabled": [[["boolean"]]],
  "WheelJoint:setMotorSpeed": [[["number"]]],
  "WheelJoint:setSpringDampingRatio": [[["number"]]],
  "WheelJoint:setSpringFrequency": [[["number"]]],
  "World:queryBoundingBox": [[["number"],["number"],["number"],["number"],["function"]]],
  "World:rayCast": [[["number"],["number"],["number"],["number"],["function"]]],
  "World:setCallbacks": [[["function"],["function"],["function","nil"],["function","nil"]]],
  "World:setContactFilter": [[["function"]]],
  "World:setGravity": [[["number"],["number"]]],
  "World:setSleepingAllowed": [[["boolean"]]],
  "World:translateOrigin": [[["number"],["number"]]],
  "World:update": [[["number"],["number","8"],["number","3"]]],
  "love.sound.newDecoder": [[["File"],["number","2048"]],[["string"],["number","2048"]]],
  "love.sound.newSoundData": [[["string"]],[["File"]],[["Decoder"]],[["number"],["number","44100"],["number","16"],["number","2"]]],
  "Decoder:seek": [[["number"]]],
  "SoundData:getSample": [[["number"]],[["number"],["number"]]],
  "SoundData:setSample": [[["number"],["number"]],[["number"],["number"],["number"]]],
  "love.system.openURL": [[["string"]]],
  "love.system.setClipboardText": [[["string"]]],
  "love.system.vibrate": [[["number","0.5"]]],
  "love.thread.getChannel": [[["string"]]],
  "love.thread.newThread": [[["string"]],[["FileData"]],[["string"]]],
  "Channel:demand": [[],[["number"]]],
  "Channel:hasRead": [[["number"]]],
  "Channel:performAtomic": [[["function"],["any"]]],
  "Channel:push": [[["Variant"]]],
  "Channel:supply": [[["Variant"]],[["Variant"],["number"]]],
  "Thread:start": [[],[["Variant"]]],
  "love.timer.sleep": [[["number"]]],
  "love.touch.getPosition": [[["light userdata"]]],
  "love.touch.getPressure": [[["light userdata"]]],
  "love.video.newVideoStream": [[["string"]],[["File"]]],
  "VideoStream:seek": [[["number"]]],
  "love.window.fromPixels": [[["number"]],[["number"],["number"]]],
  "love.window.getDesktopDimensions": [[["number","1"]]],
  "love.window.getDisplayName": [[["number","1"]]],
  "love.window.getDisplayOrientation": [[["number","nil"]]],
  "love.window.getFullscreenModes": [[["number","1"]]],
  "love.window.requestAttention": [[["boolean","false"]]],
  "love.window.setDisplaySleepEnabled": [[["boolean"]]],
  "love.window.setFullscreen": [[["boolean"]],[["boolean"],["FullscreenType"]]],
  "love.window.setIcon": [[["ImageData"]]],
  "love.window.setMode": [[["number"],["number"],["table"]]],
  "love.window.setPosition": [[["number"],["number"],["number","1"]]],
  "love.window.setTitle": [[["string"]]],
  "love.window.setVSync": [[["number"]]],
  "love.window.showMessageBox": [[["string"],["string"],["MessageBoxType","'info'"],["boolean","true"]],[["string"],["string"],["table"],["MessageBoxType","'info'"],["boolean","true"]]],
  "love.window.toPixels": [[["number"]],[["number"],["number"]]],
  "love.window.updateMode": [[["number"],["number"],["table"]]],
}
