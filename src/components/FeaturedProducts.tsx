"use client";

import Carousel from "react-multi-carousel";
import { useSelector } from "react-redux";
import { useCallback, useEffect, useRef } from "react";
import { RootState } from "../store";
import { motion } from "framer-motion";
import Link from "next/link";
import Spinner from "./Spinner";
import { syncHiddenCarouselSlides } from "../utils/carouselA11y";

const FeaturedProducts = () => {
  const responsive = {
    desktop: {
      breakpoint: { max: 3000, min: 1024 },
      items: 4,
    },
    tablet: {
      breakpoint: { max: 1024, min: 768 },
      items: 3,
    },
    mobile: {
      breakpoint: { max: 768, min: 640 },
      items: 2,
    },
    smallMobile: {
      breakpoint: { max: 640, min: 0 },
      items: 1,
    },
  };

  const { products, loading, error } = useSelector((state: RootState) => state.products);
  const carouselObserver = useRef<MutationObserver | null>(null);

  // The carousel re-applies aria-hidden on every slide change and autoplay tick,
  // and it only mounts after the products request settles. A callback ref lets
  // the observer attach whenever that subtree appears and watch the whole
  // subtree (the library adds/replaces slides) instead of patching once.
  const attachCarouselRoot = useCallback((node: HTMLDivElement | null) => {
    carouselObserver.current?.disconnect();
    carouselObserver.current = null;
    if (!node) return;
    const sync = () => syncHiddenCarouselSlides(node);
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(node, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["aria-hidden"],
    });
    carouselObserver.current = observer;
  }, []);

  useEffect(() => () => carouselObserver.current?.disconnect(), []);

  if (loading) return <Spinner />;
  if (error) return <p data-test="featured-error">{error}</p>;

  return (
    <div data-test="featured-products" ref={attachCarouselRoot} className="relative">
      <Carousel
        responsive={responsive}
        infinite={true}
        autoPlay={true}
        autoPlaySpeed={3000}
        keyBoardControl={true}
        customTransition="transform 500ms ease-in-out"
        transitionDuration={500}
        containerClass="carousel-container"
        removeArrowOnDeviceType={["tablet", "mobile"]}
        itemClass="px-4"
      >
        {products.slice(0, 8).map((product) => (
          <div key={product.id} className="h-full">
            <motion.div
              whileHover={{ y: -4 }}
              transition={{ duration: 0.2 }}
              className="bg-[#13131C] border border-[#252535] hover:border-[#FF4500]/40 rounded-2xl overflow-hidden h-full transition-colors duration-300"
            >
              <div className="relative overflow-hidden group">
                <img
                  data-test="featured-img"
                  src={product.img || "/placeholder.jpg"}
                  alt={product.name}
                  className="w-full h-48 object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-[#09090F]/60 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
                  <Link
                    href={`/products/${product.id}`}
                    data-test="featured-link"
                    className="bg-[#C2410C] hover:bg-[#A9350A] text-white font-display font-bold text-xs tracking-widest uppercase px-5 py-2.5 rounded-lg translate-y-2 group-hover:translate-y-0 transition-transform duration-300"
                  >
                    View Details
                  </Link>
                </div>
              </div>
              <div className="p-4">
                <h3
                  data-test="featured-product"
                  className="font-body font-medium text-[#F0EEFF] text-sm mb-2 line-clamp-2"
                >
                  {product.name}
                </h3>
                <p
                  data-test="product-price"
                  className="font-display font-bold text-[#FF4500] text-xl"
                >
                  ${product.price.toFixed(2)}
                </p>
              </div>
            </motion.div>
          </div>
        ))}
      </Carousel>
    </div>
  );
};

export default FeaturedProducts;
