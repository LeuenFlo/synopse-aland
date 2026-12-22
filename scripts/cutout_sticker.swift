import Foundation
import Vision
import CoreImage
import CoreImage.CIFilterBuiltins
import AppKit

// usage: cutout <in.jpg> <out.png> <outlinePx>
let args = CommandLine.arguments
let input = URL(fileURLWithPath: args[1])
let output = URL(fileURLWithPath: args[2])
let outline = Double(args[3]) ?? 12

guard let src = CIImage(contentsOf: input) else { fatalError("cannot read") }
let handler = VNImageRequestHandler(ciImage: src)
let request = VNGenerateForegroundInstanceMaskRequest()
try handler.perform([request])
guard let result = request.results?.first else { fatalError("no subject found") }
print("instances:", result.allInstances.count)
let maskBuffer = try result.generateScaledMaskForImage(forInstances: result.allInstances, from: handler)
// Maske härten und kleine Löcher in der Figur schliessen
let gain: CGFloat = 4, bias: CGFloat = -0.4
let mask = CIImage(cvPixelBuffer: maskBuffer)
  .applyingFilter("CIColorMatrix", parameters: [
    "inputRVector": CIVector(x: gain, y: 0, z: 0, w: 0),
    "inputGVector": CIVector(x: gain, y: 0, z: 0, w: 0),
    "inputBVector": CIVector(x: gain, y: 0, z: 0, w: 0),
    "inputBiasVector": CIVector(x: bias, y: bias, z: bias, w: 0),
  ])
  .applyingFilter("CIColorClamp", parameters: [:])
  .applyingFilter("CIMorphologyMaximum", parameters: ["inputRadius": 16.0])
  .applyingFilter("CIMorphologyMinimum", parameters: ["inputRadius": 16.5])
  .cropped(to: src.extent)
let cut = src.applyingFilter("CIBlendWithMask", parameters: [
  "inputBackgroundImage": CIImage.empty(),
  "inputMaskImage": mask,
]).cropped(to: src.extent)

// Weisser Stickerrand: Alphakanal aufweiten, weiss füllen, Figur darüberlegen
let pad = CGFloat(outline * 2)
let extent = cut.extent.insetBy(dx: -pad, dy: -pad)
let white = CIImage(color: .white).cropped(to: extent)
let alphaToWhite = cut.applyingFilter("CIColorMatrix", parameters: [
  "inputRVector": CIVector(x: 0, y: 0, z: 0, w: 0),
  "inputGVector": CIVector(x: 0, y: 0, z: 0, w: 0),
  "inputBVector": CIVector(x: 0, y: 0, z: 0, w: 0),
  "inputAVector": CIVector(x: 0, y: 0, z: 0, w: 1),
  "inputBiasVector": CIVector(x: 1, y: 1, z: 1, w: 0),
])
var grown = alphaToWhite.applyingFilter("CIMorphologyMaximum", parameters: ["inputRadius": outline])
// Kante glätten und wieder hart ziehen
grown = grown.applyingFilter("CIGaussianBlur", parameters: ["inputRadius": 2.0])
  .applyingFilter("CIColorMatrix", parameters: [
    "inputAVector": CIVector(x: 0, y: 0, z: 0, w: 6),
    "inputBiasVector": CIVector(x: 0, y: 0, z: 0, w: -2.5),
  ])
  .applyingFilter("CIColorClamp", parameters: [:])
let border = white.applyingFilter("CIBlendWithAlphaMask", parameters: [
  "inputBackgroundImage": CIImage.empty(),
  "inputMaskImage": grown,
])
let sticker = cut.composited(over: border).cropped(to: extent)
let ctx = CIContext()
let cs = CGColorSpace(name: CGColorSpace.sRGB)!
try ctx.writePNGRepresentation(of: sticker, to: output, format: .RGBA8, colorSpace: cs)
print("wrote", output.lastPathComponent, sticker.extent)
